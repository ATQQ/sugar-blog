import path from 'node:path'
import { joinPath, normalizePath } from '@sugarat/theme-shared'
import type { Theme } from '../../composables/config/index'

export function aliasObjectToArray(obj: Record<string, string>) {
  return Object.entries(obj).map(([find, replacement]) => ({
    find,
    replacement
  }))
}

function isBase64ImageURL(url: string) {
  // Base64 图片链接的格式为 data:image/[image format];base64,[Base64 编码的数据]
  const regex = /^data:image\/[a-z]+;base64,/
  return regex.test(url)
}

interface CoverCandidate {
  index: number
  url: string
}

interface SkipRange {
  start: number
  end: number
}

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function collectSkipRanges(content: string) {
  const ranges: SkipRange[] = []
  const fenceOpen = /^([ \t]*)(`{3,}|~{3,})(.*)$/
  let inFence = false
  let fenceMarker = ''
  let fenceStart = 0
  let offset = 0

  for (const line of content.split('\n')) {
    const lineStart = offset
    const lineEnd = offset + line.length
    const match = line.match(fenceOpen)
    if (!inFence && match) {
      inFence = true
      fenceMarker = match[2]
      fenceStart = lineStart
    }
    else if (
      inFence
      && match
      && match[2][0] === fenceMarker[0]
      && match[2].length >= fenceMarker.length
    ) {
      ranges.push({ start: fenceStart, end: lineEnd })
      inFence = false
    }
    offset = lineEnd + 1
  }
  if (inFence) {
    ranges.push({ start: fenceStart, end: content.length })
  }

  const inlineCodeRegex = /`[^`\n]+`/g
  let inlineMatch = inlineCodeRegex.exec(content)
  while (inlineMatch) {
    if (!isIndexInRanges(inlineMatch.index, ranges)) {
      ranges.push({
        start: inlineMatch.index,
        end: inlineMatch.index + inlineMatch[0].length
      })
    }
    inlineMatch = inlineCodeRegex.exec(content)
  }

  return ranges
}

function isIndexInRanges(index: number, ranges: SkipRange[]) {
  return ranges.some(range => index >= range.start && index < range.end)
}

function isLikelyHtmlCoverURL(url: string) {
  if (!url || url === '...' || url === 'url') {
    return false
  }
  // HTML 内联 data URL 常见于二维码、图标，不作为自动封面
  if (url.startsWith('data:')) {
    return false
  }
  return true
}

function extractQuotedAttr(tagSource: string, attr: string) {
  const attrRegex = new RegExp(
    `(?:^|\\s)${escapeRegExp(attr)}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`,
    'i'
  )
  const match = tagSource.match(attrRegex)
  return match?.[1] || match?.[2] || ''
}

function findFirstMarkdownImage(content: string) {
  // 保持历史行为：Markdown 图片仍按原文首次出现提取
  const match = content.match(/!\[.*?\]\((.*?)\s*(".*?")?\)/)
  if (!match?.[1]) {
    return undefined
  }
  return { index: match.index ?? 0, url: match[1] }
}

function findFirstTagImage(
  content: string,
  tag: string,
  attr: string,
  skipRanges: SkipRange[],
  options?: { htmlCover?: boolean }
) {
  if (!tag || !attr) {
    return undefined
  }
  const tagRegex = new RegExp(`<${escapeRegExp(tag)}(?=[\\s/>])[^>]*>`, 'gi')
  let match = tagRegex.exec(content)
  while (match) {
    if (!isIndexInRanges(match.index, skipRanges)) {
      const url = extractQuotedAttr(match[0], attr)
      if (url && (!options?.htmlCover || isLikelyHtmlCoverURL(url))) {
        return { index: match.index, url }
      }
    }
    match = tagRegex.exec(content)
  }
  return undefined
}

function matchCustomImage(content: string, rules: Theme.CoverRuleItem[], skipRanges: SkipRange[]) {
  let first: CoverCandidate | undefined
  for (const { element, attr } of rules) {
    const match = findFirstTagImage(content, element, attr, skipRanges, { htmlCover: true })
    if (!match) {
      continue
    }
    if (!first || match.index < first.index) {
      first = match
    }
  }
  return first
}

/**
 * 从文档内容中提取封面
 * @param content 文档内容
 * @param route 文档路由
 * @param coverRule 自定义封面提取规则
 */
export function getFirstImagURLFromMD(content: string, route: string, coverRule?: Theme.CoverRule) {
  let url = ''

  // 函数形式的自定义规则优先级最高，返回有效地址时直接使用
  if (typeof coverRule === 'function') {
    try {
      url = coverRule(content) || ''
    }
    catch {
      url = ''
    }
  }

  if (!url) {
    const skipRanges = collectSkipRanges(content)
    const candidates: CoverCandidate[] = []
    const mdMatch = findFirstMarkdownImage(content)
    if (mdMatch) {
      candidates.push(mdMatch)
    }
    const htmlMatch = findFirstTagImage(content, 'img', 'src', skipRanges, { htmlCover: true })
    if (htmlMatch) {
      candidates.push(htmlMatch)
    }
    if (Array.isArray(coverRule)) {
      const customMatch = matchCustomImage(content, coverRule, skipRanges)
      if (customMatch) {
        candidates.push(customMatch)
      }
    }
    // 取文档中出现位置最靠前的图片
    candidates.sort((a, b) => a.index - b.index)
    url = candidates[0]?.url || ''
  }

  const isHTTPSource = url && url.startsWith('http')
  if (!url) {
    return ''
  }

  if (isHTTPSource || isBase64ImageURL(url)) {
    return url
  }

  const paths = joinPath('/', route).split('/')
  paths.splice(paths.length - 1, 1)
  const relativePath = url.startsWith('/') ? url : path.join(paths.join('/') || '', url)
  return joinPath('/', normalizePath(relativePath))
}

export function debounce(func: any, delay = 1000) {
  let timeoutId: any
  return (...rest: any[]) => {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => {
      func(...rest)
    }, delay)
  }
}

export function isEqual(obj1: any, obj2: any, excludeKeys: string[] = []) {
  const keys1 = Object.keys(obj1).filter(key => !excludeKeys.includes(key))
  const keys2 = Object.keys(obj2).filter(key => !excludeKeys.includes(key))

  if (keys1.length !== keys2.length) {
    return false
  }

  for (const key of keys1) {
    if (!keys2.includes(key)) {
      return false
    }
    const val1 = obj1[key]
    const val2 = obj2[key]
    const areObjects = isObject(val1) && isObject(val2)
    if (
      (areObjects && !isEqual(val1, val2, excludeKeys))
      || (!areObjects && val1 !== val2)
    ) {
      return false
    }
  }

  return true
}

export function isObject(obj: any) {
  return obj != null && typeof obj === 'object'
}
