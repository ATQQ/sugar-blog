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

const imageRegex = /!\[.*?\]\((.*?)\s*(".*?")?\)/
const htmlImageRegex = /<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/i

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function matchCustomImage(content: string, rules: Theme.CoverRuleItem[]) {
  let first: { index: number; url: string } | undefined
  for (const { element, attr } of rules) {
    const regex = new RegExp(
      `<${escapeRegExp(element)}\\b[^>]*?\\b${escapeRegExp(attr)}\\s*=\\s*["']([^"']+)["']`,
      'i'
    )
    const match = content.match(regex)
    if (!match?.[1]) {
      continue
    }
    const index = match.index ?? 0
    if (!first || index < first.index) {
      first = { index, url: match[1] }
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
    url = coverRule(content) || ''
  }

  if (!url) {
    const candidates: Array<{ index: number; url: string }> = []
    const mdMatch = content.match(imageRegex)
    if (mdMatch?.[1]) {
      candidates.push({ index: mdMatch.index ?? 0, url: mdMatch[1] })
    }
    const htmlMatch = content.match(htmlImageRegex)
    if (htmlMatch?.[1]) {
      candidates.push({ index: htmlMatch.index ?? 0, url: htmlMatch[1] })
    }
    if (Array.isArray(coverRule)) {
      const customMatch = matchCustomImage(content, coverRule)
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
