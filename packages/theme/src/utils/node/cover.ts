import path from 'node:path'
import { joinPath, normalizePath } from '@sugarat/theme-shared'
import type { Theme } from '../../composables/config/index'

interface CoverCandidate {
  index: number
  url: string
}

interface TextRange {
  start: number
  end: number
}

const markdownImageRegex = /!\[.*?\]\((.*?)\s*(".*?")?\)/

function isBase64ImageURL(url: string) {
  // Base64 图片链接的格式为 data:image/[image format];base64,[Base64 编码的数据]
  return /^data:image\/[a-z]+;base64,/.test(url)
}

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function isInsideRanges(index: number, ranges: TextRange[]) {
  return ranges.some(range => index >= range.start && index < range.end)
}

/**
 * 扫描围栏代码块。未闭合的代码块会覆盖到文末，避免示例内容泄漏到后续匹配。
 */
function collectFenceRanges(content: string) {
  const ranges: TextRange[] = []
  const fenceLine = /^([ \t]*)(`{3,}|~{3,})(.*)$/
  let fenceMarker = ''
  let fenceStart = 0
  let offset = 0

  for (const line of content.split('\n')) {
    const lineEnd = offset + line.length
    const match = line.match(fenceLine)

    if (!fenceMarker && match) {
      fenceMarker = match[2]
      fenceStart = offset
    }
    else if (
      fenceMarker
      && match
      && match[2][0] === fenceMarker[0]
      && match[2].length >= fenceMarker.length
    ) {
      ranges.push({ start: fenceStart, end: lineEnd })
      fenceMarker = ''
    }

    offset = lineEnd + 1
  }

  if (fenceMarker) {
    ranges.push({ start: fenceStart, end: content.length })
  }

  return ranges
}

/**
 * 扫描行内代码。已经落在围栏代码块里的片段不再重复记录。
 */
function collectInlineCodeRanges(content: string, fenceRanges: TextRange[]) {
  const ranges: TextRange[] = []
  for (const match of content.matchAll(/`[^`\n]+`/g)) {
    if (isInsideRanges(match.index, fenceRanges)) {
      continue
    }
    ranges.push({
      start: match.index,
      end: match.index + match[0].length
    })
  }
  return ranges
}

function collectCodeRanges(content: string) {
  const fenceRanges = collectFenceRanges(content)
  return [...fenceRanges, ...collectInlineCodeRanges(content, fenceRanges)]
}

/**
 * HTML / 自定义标签里的地址是否适合作为自动封面。
 * 占位符和 data URL 常见于示例、二维码、图标。
 */
function isUsableTagCoverURL(url: string) {
  return !!url && url !== '...' && url !== 'url' && !url.startsWith('data:')
}

function readQuotedAttr(tagSource: string, attr: string) {
  // 只读取独立属性名，避免 src 命中 data-src、:src
  const attrRegex = new RegExp(
    `(?:^|\\s)${escapeRegExp(attr)}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`,
    'i'
  )
  const match = tagSource.match(attrRegex)
  return match?.[1] || match?.[2] || ''
}

/**
 * Markdown 图片保持历史行为：按原文首次出现提取。
 */
function findFirstMarkdownImage(content: string): CoverCandidate | undefined {
  const match = content.match(markdownImageRegex)
  if (!match?.[1]) {
    return undefined
  }
  return { index: match.index ?? 0, url: match[1] }
}

/**
 * 在正文里查找指定标签的首个可用属性值。
 * 标签名按完整名称匹配，img 不会命中 img-auto-parallax。
 */
function findFirstTagImage(
  content: string,
  tag: string,
  attr: string,
  skipRanges: TextRange[]
): CoverCandidate | undefined {
  if (!tag || !attr) {
    return undefined
  }

  const tagRegex = new RegExp(`<${escapeRegExp(tag)}(?=[\\s/>])[^>]*>`, 'gi')
  for (const match of content.matchAll(tagRegex)) {
    if (isInsideRanges(match.index, skipRanges)) {
      continue
    }
    const url = readQuotedAttr(match[0], attr)
    if (isUsableTagCoverURL(url)) {
      return { index: match.index, url }
    }
  }
  return undefined
}

function findFirstCustomImage(
  content: string,
  rules: Theme.CoverRuleItem[],
  skipRanges: TextRange[]
) {
  let first: CoverCandidate | undefined
  for (const { element, attr } of rules) {
    const match = findFirstTagImage(content, element, attr, skipRanges)
    if (match && (!first || match.index < first.index)) {
      first = match
    }
  }
  return first
}

function runCoverRuleFn(coverRule: Theme.CoverRule | undefined, content: string) {
  if (typeof coverRule !== 'function') {
    return ''
  }
  try {
    return coverRule(content) || ''
  }
  catch {
    // 自定义函数失败时回退默认提取，避免打断整站文章 meta 生成
    return ''
  }
}

/**
 * 默认规则：Markdown 图片、HTML img，以及数组形式的 coverRule 一起比较位置。
 */
function pickDefaultCoverURL(content: string, coverRule?: Theme.CoverRule) {
  const skipRanges = collectCodeRanges(content)
  const candidates: CoverCandidate[] = []

  const markdownImage = findFirstMarkdownImage(content)
  if (markdownImage) {
    candidates.push(markdownImage)
  }

  const htmlImage = findFirstTagImage(content, 'img', 'src', skipRanges)
  if (htmlImage) {
    candidates.push(htmlImage)
  }

  if (Array.isArray(coverRule)) {
    const customImage = findFirstCustomImage(content, coverRule, skipRanges)
    if (customImage) {
      candidates.push(customImage)
    }
  }

  candidates.sort((a, b) => a.index - b.index)
  return candidates[0]?.url || ''
}

/**
 * 把提取到的地址转成站点可用路径。
 * HTTP 和 Base64 原样返回，相对路径按文章路由补全。
 */
function resolveCoverURL(url: string, route: string) {
  if (!url) {
    return ''
  }
  if (url.startsWith('http') || isBase64ImageURL(url)) {
    return url
  }

  const paths = joinPath('/', route).split('/')
  paths.splice(paths.length - 1, 1)
  const relativePath = url.startsWith('/') ? url : path.join(paths.join('/') || '', url)
  return joinPath('/', normalizePath(relativePath))
}

/**
 * 从文档内容中提取封面
 * @param content 文档内容
 * @param route 文档路由
 * @param coverRule 自定义封面提取规则
 */
export function getFirstImagURLFromMD(content: string, route: string, coverRule?: Theme.CoverRule) {
  // 函数形式优先级最高；返回空或抛错时再走默认提取
  const url = runCoverRuleFn(coverRule, content) || pickDefaultCoverURL(content, coverRule)
  return resolveCoverURL(url, route)
}
