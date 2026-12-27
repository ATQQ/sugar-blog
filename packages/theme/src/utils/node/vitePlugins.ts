import type { HeadConfig, SiteConfig } from 'vitepress'
import {
  pagefindPlugin
} from 'vitepress-plugin-pagefind'
import { RssPlugin } from 'vitepress-plugin-rss'
import type { PluginOption } from 'vite'
import { cacheAllGitTimestamps, joinPath } from '@sugarat/theme-shared'
import { AnnouncementPlugin } from 'vitepress-plugin-announcement'
import { artalkPlugin } from 'vitepress-plugin-artalk'
import { back2topPlugin } from 'vitepress-plugin-back2top'
import { giscusPlugin } from 'vitepress-plugin-giscus'
import { groupIconVitePlugin } from 'vitepress-plugin-group-icons'
import { ImagePreviewPlugin } from 'vitepress-plugin-image-preview'
import type { Theme } from '../../composables/config/index'
import { _require } from './mdPlugins'
import { themeReloadPlugin } from './hot-reload-plugin'
import { getArticles } from './theme'

export function getVitePlugins(cfg: Partial<Theme.BlogConfig> = {}) {
  const plugins: any[] = []

  // 强制 SSR 构建内联主题包，避免主题 dist 产物中的裸 CSS 导入
  // 被 Node 原生加载时报 ERR_UNKNOWN_FILE_EXTENSION ".css"
  plugins.push(patchThemeSSRPlugin())

  // 缓存所有文章的 git 提交时间
  plugins.push(cacheAllGitTimestampsPlugin())

  // 图片预览
  plugins.push(ImagePreviewPlugin(cfg?.imagePreview))

  // 处理自定义主题色
  if (cfg.themeColor) {
    plugins.push(setThemeScript(cfg.themeColor))
  }
  // 自动重载首页
  plugins.push(themeReloadPlugin())

  // 主题 pageData生成
  plugins.push(providePageData(cfg))

  // 处理 cover image 的路径（暂只支持自动识别的文章首图）
  plugins.push(coverImgTransform())
  // 内置 pagefind
  if (cfg && cfg.search !== false) {
    const ops = cfg.search instanceof Object ? cfg.search : {}
    plugins.push(
      pagefindPlugin({
        ...ops,
      })
    )
  }

  // 内置支持 Markdown 流程图 Mermaid
  if (cfg?.mermaid !== false) {
    const { MermaidPlugin } = _require('vitepress-plugin-mermaid')
    plugins.push(inlineInjectMermaidClient())
    plugins.push(MermaidPlugin(cfg?.mermaid === true ? {} : (cfg?.mermaid ?? {})))
  }

  // 内置支持RSS
  if (cfg?.RSS) {
    ;[cfg?.RSS].flat().forEach(rssConfig => plugins.push(RssPlugin(rssConfig)))
  }

  // 内置支持 giscus 评论
  if (cfg?.comment && typeof cfg.comment !== 'boolean') {
    const commentConfig = cfg.comment
    const isArtalk = (commentConfig as any).type === 'artalk'
    if (isArtalk) {
      const { mobileMinify, label, icon, marginBottom, iconSize } = commentConfig as any
      plugins.push(artalkPlugin({
        ...(commentConfig as any).options,
        mobileMinify,
        label,
        icon,
        marginBottom,
        iconSize,
      }))
    }
    const isGiscus = (commentConfig as any).type === 'giscus' || (commentConfig as any).repo
    if (isGiscus) {
      const { mobileMinify, label, icon, marginBottom, iconSize } = commentConfig as any
      const options = {
        ...(commentConfig as any).options,
        ...commentConfig,
        mobileMinify,
        label,
        icon,
        marginBottom,
        iconSize,
      }
      plugins.push(giscusPlugin(options))
    }
  }

  // 内置支持 全局公告
  if (cfg?.popover) {
    plugins.push(AnnouncementPlugin(cfg.popover))
  }

  // 内置支持 group icon
  if (cfg?.groupIcon !== false) {
    plugins.push(patchGroupIconPlugin())
    plugins.push(groupIconVitePlugin(cfg?.groupIcon))
  }

  // patch tabs
  if (cfg?.tabs !== false) {
    plugins.push(patchTabsPlugin())
  }

  // patch timeline
  if (cfg?.timeline !== false) {
    plugins.push(patchTimelinePlugin())
  }
  // 内置支持 back-to-top
  if (cfg?.backToTop !== false) {
    const options = typeof cfg.backToTop === 'object' ? cfg.backToTop : {}
    plugins.push(back2topPlugin(options))
  }
  return plugins
}

export function patchGroupIconPlugin() {
  return createPatchPlugin({
    name: '@sugarat/theme-plugin-patch-group-icon',
    replacements: {
      '/*! replace-group-icon-import-code */': 'import \'virtual:group-icons.css\''
    }
  })
}

export function extractDefaultExportString(info: any): string | undefined {
  try {
    // AST 优先：兼容 Literal 与无表达式的 TemplateLiteral
    // 注意：读取 info.ast 需放在 try 内，rolldown 不支持 ModuleInfo#ast 会抛错，
    // 此时回退到下方的正则解析（兼容 rolldown-vite）
    const ast: any = info.ast
    if (ast && Array.isArray(ast.body)) {
      for (const node of ast.body) {
        if (node.type === 'ExportDefaultDeclaration') {
          const decl = node.declaration
          if (decl?.type === 'Literal' && typeof decl.value === 'string') {
            return decl.value
          }
          if (decl?.type === 'TemplateLiteral' && (decl.expressions?.length ?? 0) === 0) {
            return decl.quasis?.[0]?.value?.cooked
          }
        }
      }
    }
  }
  catch (_) {
    // 忽略 AST 解析异常，走回退
  }
  // 正则回退：兼容 ' " ` 三种引号与空白
  const m = info.code?.match(/export\s+default\s+(['"`])([\s\S]*?)\1/)
  if (m?.[2]) {
    return m[2]
  }
  // Vite 8 / Rolldown 资源模块：export default import.meta.ROLLDOWN_FILE_URL_<id>
  const rollupAsset = info.code?.match(/export\s+default\s+(import\.meta\.ROLLDOWN_FILE_URL_\w+)(?:\s*\+\s*(['"`])([\s\S]*?)\2)?/)
  if (rollupAsset) {
    return rollupAsset[3] ? `${rollupAsset[1]}${rollupAsset[3]}` : rollupAsset[1]
  }
}

/**
 * 0.5.28 起主题入口由源码（src/index.ts）改为构建产物（dist/index.mjs），
 * 产物中包含裸 CSS 导入（import './styles/index.css'）。
 * SSR 构建默认会将 node_modules 中的包 externalize，渲染页面时由 Node 原生加载，
 * Node 无法处理 CSS 导入，导致 ERR_UNKNOWN_FILE_EXTENSION ".css" 崩溃。
 *
 * 此插件将主题自身加入 ssr.noExternal，让 Vite 在 SSR 构建时将主题内联进
 * server bundle 并接管 CSS 处理（客户端构建本就如此，行为保持一致）。
 */
export function patchThemeSSRPlugin() {
  return {
    name: '@sugarat/theme-plugin-ssr-noexternal',
    enforce: 'pre',
    config(config: any) {
      config.ssr ??= {}
      const noExternal = config.ssr.noExternal
      const targets = ['@sugarat/theme']
      config.ssr.noExternal = Array.isArray(noExternal)
        ? [...new Set([...noExternal, ...targets])]
        : noExternal === true
          ? true
          : targets
    }
  }
}

export function patchTabsPlugin() {
  const localStorageCode = 'const ls = typeof localStorage !== "undefined" ? localStorage : null;'
  const safeLocalStorageCode = `const getSafeLocalStorage = () => {
try {
return typeof globalThis !== "undefined" && "localStorage" in globalThis ? globalThis.localStorage : null;
} catch {
return null;
}
};
const ls = getSafeLocalStorage();`

  return {
    name: '@sugarat/theme-plugin-patch-tabs',
    enforce: 'pre',
    config(config: any) {
      config.ssr ??= {}
      const noExternal = config.ssr.noExternal
      config.ssr.noExternal = Array.isArray(noExternal)
        ? [...new Set([...noExternal, 'vitepress-plugin-tabs'])]
        : noExternal === true
          ? true
          : ['vitepress-plugin-tabs']
    },
    transform(code: string, id: string) {
      if (isThemeClientIndex(id, code)) {
        return code
          .replace('/*! replace-tabs-import-code */', 'import { enhanceAppWithTabs } from \'vitepress-plugin-tabs/client\'')
          .replace('/*! replace-tabs-enhance-app-code */', 'enhanceAppWithTabs(ctx.app)')
      }

      if (id.includes('/vitepress-plugin-tabs/') && code.includes(localStorageCode)) {
        return code.replace(localStorageCode, safeLocalStorageCode)
      }

      return code
    }
  }
}

export function registerVitePlugins(vpCfg: any, plugins: any[]) {
  vpCfg.vite = {
    plugins,
    ...vpCfg.vite,
  }
}

export function inlineInjectMermaidClient() {
  return createPatchPlugin({
    name: '@sugarat/theme-plugin-inline-inject-mermaid-client',
    replacements: {
      '/*! replace-mermaid-import-code */': 'import Mermaid from \'vitepress-plugin-mermaid/Mermaid.vue\'',
      '/*! replace-mermaid-mounted-code */': 'if (!ctx.app.component(\'Mermaid\')) { ctx.app.component(\'Mermaid\', Mermaid) }'
    }
  })
}

/** 匹配主题客户端入口：本地 workspace 走 src，npm 发布产物走 dist */
function isThemeClientIndex(id: string, code: string) {
  // mkdist 会剥掉普通 // 注释，占位改用 /*! */ 以随产物保留
  if (!code.includes('/*! @sugarat/theme index */'))
    return false
  // Vite 8（VitePress 2.0）dev 下会给 node_modules 模块追加 `?v=<hash>` 查询参数，
  // 直接 endsWith 会匹配失败导致补丁插件跳过，需先剥离查询串
  const cleanId = id.split('?')[0]
  return cleanId.endsWith('theme/src/index.ts')
    || cleanId.endsWith('theme/dist/index.mjs')
    || cleanId.endsWith('theme/dist/index.js')
}

function createPatchPlugin({ name, replacements }: { name: string; replacements: Record<string, string> }) {
  return {
    name,
    enforce: 'pre',
    transform(code: string, id: string) {
      if (isThemeClientIndex(id, code)) {
        let newCode = code
        for (const [key, value] of Object.entries(replacements)) {
          newCode = newCode.replace(key, value)
        }
        return newCode
      }
      return code
    }
  }
}

export function inlineBuildEndPlugin(buildEndFn: any[]) {
  let rewrite = false
  return {
    name: '@sugarar/theme-plugin-build-end',
    enforce: 'pre',
    configResolved(config: any) {
      // 避免重复定义
      if (rewrite) {
        return
      }
      const vitepressConfig: SiteConfig = config.vitepress
      if (!vitepressConfig) {
        return
      }
      rewrite = true
      // 添加 自定义 vitepress build 的钩子
      const selfBuildEnd = vitepressConfig.buildEnd
      vitepressConfig.buildEnd = (siteCfg) => {
        selfBuildEnd?.(siteCfg)
        buildEndFn
          .filter(fn => typeof fn === 'function')
          .forEach(fn => fn(siteCfg))
      }
    }
  }
}

// 支持frontmatter中的相对路径图片自动处理
export function coverImgTransform() {
  let blogConfig: Theme.BlogConfig
  let vitepressConfig: SiteConfig
  let assetsDir: string

  const relativeMetaName: (keyof Theme.PageMeta)[] = ['cover']
  const relativeMeta: Theme.PageMeta[] = []
  const relativeMetaMap: Record<string, Theme.PageMeta> = {}
  const viteAssetsMap: Record<string, string> = {}
  const relativePathMap: Record<string, string> = {}
  return {
    name: '@sugarat/theme-plugin-cover-transform',
    apply: 'build',
    // enforce: 'pre',
    configResolved(config: any) {
      vitepressConfig = config.vitepress
      assetsDir = vitepressConfig.assetsDir
      blogConfig = config.vitepress.site.themeConfig.blog

      const pagesData = [...blogConfig.pagesData]
      // 兼容国际化
      if (vitepressConfig.site.locales && Object.keys(vitepressConfig.site.locales).length > 1 && blogConfig?.locales) {
        Object.values(blogConfig?.locales).map(v => v.pagesData)
          .filter(v => !!v)
          .forEach(v => pagesData.push(...v))
      }
      // 提取所有相对路径的属性
      pagesData.forEach((v) => {
        relativeMetaName.forEach((k) => {
          const value = v.meta[k]
          if (value && typeof value === 'string' && value.startsWith('/')) {
            const absolutePath = `${vitepressConfig.srcDir}${value}`

            // 已经映射后的值
            if (relativePathMap[absolutePath]) {
              Object.assign(v.meta, {
                [k]: relativeMetaMap[absolutePath][k]
              })
            }

            relativePathMap[value] = absolutePath
            relativePathMap[absolutePath] = value
            if (!relativeMeta.includes(v.meta)) {
              relativeMeta.push(v.meta)
            }
            relativeMetaMap[absolutePath] = v.meta
          }
        })
      })
    },
    moduleParsed(info) {
      if (!relativePathMap[info.id]) {
        return
      }
      const asset = extractDefaultExportString(info)
      if (!asset) {
        console.warn(`[coverImgTransform] 解析默认导出失败: ${info.id}`)
        return
      }

      viteAssetsMap[info.id] = asset
      viteAssetsMap[asset] = info.id

      // 换成 ViteAssets，影响输出 HTML
      relativeMeta.forEach((meta) => {
        relativeMetaName.forEach((k) => {
          const value = meta[k]
          if (!value || !relativePathMap[value as string]) {
            return
          }
          const viteAsset = viteAssetsMap[relativePathMap[value as string]]
          if (viteAsset) {
            Object.assign(meta, { [k]: viteAsset })
          }
        })
      })
    },
    generateBundle(_: any, bundle: Record<string, any>) {
      // 换成 最终输出路径，影响 CSR 内容
      const assetsMap = Object.entries(bundle).filter(([key]) => {
        return key.startsWith(assetsDir)
      }).map(([_, value]) => {
        return value
      }).filter(v => v.type === 'asset')

      if (!assetsMap.length) {
        return
      }

      relativeMeta.forEach((meta) => {
        relativeMetaName.forEach((k) => {
          const value = meta[k]
          if (!value || !viteAssetsMap[value as string]) {
            return
          }
          const absolutePath = viteAssetsMap[value as string]
          const matchAsset = assetsMap.find(v => joinPath(`${vitepressConfig.srcDir}/`, v.originalFileName) === absolutePath)
          if (matchAsset) {
            Object.assign(meta, { [k]: joinPath('/', matchAsset.fileName) })
          }
        })
      })
    }
  } as PluginOption
}

export function providePageData(cfg: Partial<Theme.BlogConfig>) {
  return {
    name: '@sugarat/theme-plugin-provide-page-data',
    async config(config: any, env) {
      const vitepressConfig: SiteConfig = config.vitepress
      const pagesData = await getArticles(cfg, vitepressConfig)
      if (vitepressConfig.site.locales && Object.keys(vitepressConfig.site.locales).length > 1) {
        if (!vitepressConfig.site.themeConfig.blog.locales) {
          vitepressConfig.site.themeConfig.blog.locales = {}
        }
        // 兼容国际化
        const localeKeys = Object.keys(vitepressConfig.site.locales)
        localeKeys.forEach((localeKey) => {
          if (!vitepressConfig.site.themeConfig.blog.locales[localeKey]) {
            vitepressConfig.site.themeConfig.blog.locales[localeKey] = {}
          }

          vitepressConfig.site.themeConfig.blog.locales[localeKey].pagesData = pagesData.filter((v) => {
            const { route } = v
            const isRoot = localeKey === 'root'
            if (isRoot) {
              return !localeKeys.filter(v => v !== 'root').some(k => route.startsWith(`/${k}`))
            }
            return route.startsWith(`/${localeKey}`)
          })
        })
        if (env.mode === 'production') {
          return
        }
      }
      vitepressConfig.site.themeConfig.blog.pagesData = pagesData
    },
  } as PluginOption
}

export function cacheAllGitTimestampsPlugin() {
  return {
    name: '@sugarat/theme-plugin-cache-all-git-timestamps',
    async config(config: any) {
      const { srcDir } = config.vitepress
      await cacheAllGitTimestamps(srcDir)
    },
  } as PluginOption
}

export function setThemeScript(
  themeColor: Theme.ThemeColor
) {
  let resolveConfig: any
  const pluginOps: PluginOption = {
    name: '@sugarat/theme-plugin-theme-color-script',
    enforce: 'pre',
    configResolved(config: any) {
      if (resolveConfig) {
        return
      }
      resolveConfig = config

      const vitepressConfig: SiteConfig = config.vitepress
      if (!vitepressConfig) {
        return
      }
      // 通过 head 添加额外的脚本注入
      const selfTransformHead = vitepressConfig.transformHead
      vitepressConfig.transformHead = async (ctx) => {
        const selfHead = (await Promise.resolve(selfTransformHead?.(ctx))) || []
        return selfHead.concat([
          ['script', { type: 'text/javascript' }, `;(function() {
            document.documentElement.setAttribute("theme", "${themeColor}");
          })()`]
        ] as HeadConfig[])
      }
    }
  }
  return pluginOps
}
function patchTimelinePlugin() {
  return createPatchPlugin({
    name: '@sugarat/theme-plugin-patch-timeline',
    replacements: {
      '/*! replace-timeline-import-code */': 'import \'vitepress-markdown-timeline/dist/theme/index.css\''
    }
  })
}
