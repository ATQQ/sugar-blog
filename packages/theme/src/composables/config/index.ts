/* eslint-disable ts/no-namespace */
import type { DefaultTheme } from 'vitepress'
import type { BackToTopPluginOptions } from 'vitepress-plugin-back2top'
import type { RSSOptions } from 'vitepress-plugin-rss'
import type { Mapping, Repo } from '@giscus/vue'
import type { ModelOptions, WidgetOptions } from 'l2d-widget'
import type { PagefindConfig } from 'vitepress-plugin-pagefind'
import type { AnnouncementOptions } from 'vitepress-plugin-announcement'
import type { ImagePreviewOptions } from 'vitepress-plugin-image-preview'

type RSSPluginOptions = RSSOptions
type Oml2dOptions = Omit<WidgetOptions, 'model'> & {
  model?: WidgetOptions['model']
  /**
   * 移动端尺寸，命中 max-width: 768px 时覆盖 size
   */
  mobileSize?: WidgetOptions['size']
  /**
   * @deprecated 请使用 l2d-widget 的 model 配置
   */
  models?: ModelOptions[]
  /**
   * @deprecated 新版 l2d-widget 无移动端独立配置，主题运行时仍会兼容 false 关闭移动端展示
   */
  mobileDisplay?: boolean
}

export type ThemeableImage =
  | string
  | { src: string; alt?: string }
  | { light: string; dark: string; alt?: string }

export namespace Theme {
  export interface PageMeta {
    title: string
    date: string
    tag?: string[]
    description?: string
    descriptionHTML?: string
    cover?: string
    hiddenCover?: boolean
    readingTime?: boolean
    sticky?: number
    author?: string
    hidden?: boolean
    layout?: string
    // old
    categories: string[]
    tags: string[]
    /**
     * 文章首页置顶
     */
    top?: number
    /**
     * 手动控制相关文章列表的顺序
     */
    recommend?: number | false | string | string[] | [...string[], number]
    /**
     * TODO: 待开发
     * 时间线
     */
    timeline: string
    /**
     * TODO: 待开发
     * 专栏&合集
     */
    album: string
    // 是否发布
    publish?: boolean
    /**
     * 文章作者，标签等信息插入位置
     * @default 'h1'
     */
    docMetaInsertSelector?: string
    /**
     * 文章作者，标签等信息插入位置
     * @default 'after'
     */
    docMetaInsertPosition?: 'before' | 'after'
  }
  export interface PageData {
    route: string
    meta: PageMeta
  }
  export interface activeTag {
    label: string
    /**
     * @type {string}
     */
    type: any
  }

  export type CommentConfig = ((GiscusOption & CommentCommonConfig) | GiscusConfig | ArtalkConfig)

  export interface CommentCommonConfig {
    /**
     * @default '评论'
     */
    label?: string
    /**
     * 自定义图标，SVG 格式
     * @recommend https://iconbuddy.app/search?q=fire
     */
    icon?: string
    /**
     * 移动端最小化按钮
     * @default true
     */
    mobileMinify?: boolean
    /**
     * 指定按钮距离屏幕下边缘的距离
     * @default 40
     */
    marginBottom?: number
    /**
     * 指定图标的大小
     * @default 20
     */
    iconSize?: number
  }
  export interface GiscusConfig extends CommentCommonConfig {
    type: 'giscus'
    options: GiscusOption
  }
  export interface ArtalkConfig extends CommentCommonConfig {
    type: 'artalk'
    options: ArtalkOption
  }
  export interface GiscusOption {
    repo: Repo
    repoId: string
    category: string
    categoryId: string
    mapping?: Mapping
    inputPosition?: 'top' | 'bottom'
    lang?: string
    loading?: 'lazy' | 'eager'
    showCommentBtn?: boolean
  }
  export interface ArtalkOption {
    site: string
    server: string
  }

  export interface HotArticle {
    /**
     * 自定义标题，支持SVG + 文字
     * @default '🔥 精选文章'
     */
    title?: string
    pageSize?: number
    nextText?: string
    empty?: string | boolean
  }
  export interface SidebarConfig {
    /**
     * 是否支持展开/收起侧边栏
     * @default true
     */
    collapsible?: boolean
    /**
     * 初始状态是否默认收起
     * @default false
     */
    collapsed?: boolean
    /**
     * 收起按钮悬停文案
     * @default '收起'
     */
    collapseText?: string
    /**
     * 展开按钮悬停文案
     * @default '展开'
     */
    expandText?: string
  }

  export interface RecommendArticle {
    title?: string
    pageSize?: number
    /**
     * 分页样式：
     * - 'pager': 页码胶囊（上一页 / 页码输入 / 下一页）
     * - 'next': 旧版「换一组」按钮
     * @default 配置了 nextText 时为 'next'，否则为 'pager'
     */
    pagination?: 'pager' | 'next'
    /**
     * 'next' 分页模式下的按钮文案
     * @default '换一组'
     */
    nextText?: string
    /**
     * 是否展示标题搜索
     * @default false
     */
    search?: boolean
    /**
     * 是否展示当前正在浏览的文章在左侧
     * @default true（mode 为 'home' 时默认不展示）
     */
    showSelf?: boolean
    /**
     * 自定义文章过滤
     */
    filter?: (page: Theme.PageData) => boolean
    /**
     * 自定义排序
     * @default 'date'
     */
    sort?: 'date' | 'filename' | ((a: Theme.PageData, b: Theme.PageData) => number)
    /**
     * 当没有推荐文章时的提示，设置为 false 则不展示
     * @default '暂无相关文章'
     */
    empty?: string | boolean
    /**
     * 设置推荐文章的展示风格
     * @default 'sidebar'
     */
    style?: 'card' | 'sidebar'
    /**
     * 是否在左侧显示日期
     * @default true
     */
    showDate?: boolean
    /**
     * 是否在左侧展示序号
     * @default true
     */
    showNum?: boolean
    /**
     * 文章列表数据来源：
     * - 'home': 展示首页文章列表（置顶优先 + 日期倒序）
     * - 'directory': 仅展示同目录/同分类文章
     * @default 'directory'
     */
    mode?: 'home' | 'directory'
    /**
     * @deprecated 请使用 sidebar.collapsible，同时配置时以 sidebar 为准
     */
    collapsible?: boolean
    /**
     * @deprecated 请使用 sidebar.collapsed，同时配置时以 sidebar 为准
     */
    collapsed?: boolean
    /**
     * @deprecated 请使用 sidebar.collapseText，同时配置时以 sidebar 为准
     */
    collapseText?: string
    /**
     * @deprecated 请使用 sidebar.expandText，同时配置时以 sidebar 为准
     */
    expandText?: string
    /**
     * 侧栏标题旁搜索按钮悬停文案
     * @default '搜索文章'
     */
    searchText?: string
    /**
     * 侧栏标题搜索输入框占位文案
     * @default '搜索文章标题'
     */
    searchPlaceholder?: string
    /**
     * 侧栏标题搜索无结果时的提示
     * @default '暂无文章'
     */
    searchEmpty?: string
    /**
     * 侧边栏底部预留高度，避免遮挡左下方桌宠等内容
     * @default '160px'
     */
    bottomOffset?: number | string
  }

  export interface HomeAnalysis {
    articles?: {
      title?: string[]
    }
  }

  export interface HomeBlog {
    name?: string
    motto?: string
    inspiring?: string | string[]
    inspiringTimeout?: number
    pageSize?: number
    author?: string | boolean
    logo?: string | boolean
    /**
     * @default 'card'
     */
    avatarMode?: 'card' | 'split'
    /**
     * 首页数据分析卡片
     */
    analysis?: HomeAnalysis
    /**
     * 首页博客信息卡片是否在移动端折叠展示
     * @default false
     */
    blogInfoCollapsible?: boolean
    /**
     * 旋转的配置
     */
    hoverSpin?: boolean | HoverSpinConfig
  }

  export interface HoverSpinConfig {
    /**
     * 旋转的加速度
     * @default 180
     */
    accel?: number
    /**
     * 旋转的最大角速度
     * @default 2160
     */
    maxVel?: number
    /**
     * 缓停时长
     * @default 1500
     */
    decelDuration?: number
  }

  export interface ArticleConfig {
    /**
     * 文章分析数据展示标题
     */
    analyzeTitles?: ArticleAnalyzeTitles
    readingTime?: boolean
    /**
     * 阅读时间分析展示位置
     * @default 'inline'
     */
    readingTimePosition?: 'inline' | 'newLine' | 'top'
    hiddenCover?: boolean
  }

  export interface ArticleAnalyzeTitles {
    /**
     * 字数：{{value}} 个字
     */
    topWordCount?: string
    /**
     * 预计：{{value}} 分钟
     */
    topReadTime?: string
    /**
     * {{value}} 个字
     */
    inlineWordCount?: string
    /**
     * {{value}} 分钟
     */
    inlineReadTime?: string
    /**
     * 文章字数
     */
    wordCount?: string
    /**
     * 预计阅读时间
     */
    readTime?: string
    /**
     * 本文作者
     */
    author?: string
    /**
     * 发布时间
     */
    publishDate?: string
    /**
     * 最近修改时间
     */
    lastUpdated?: string
    /**
     * 标签
     */
    tag?: string
  }
  export interface Alert {
    type: 'success' | 'warning' | 'info' | 'error' | 'primary'
    /**
     * 细粒度的时间控制
     * 默认展示时间，-1 只展示1次，其它数字为每次都展示，一定时间后自动消失，0为不自动消失
     * 配置改变时，会重新触发展示
     */
    duration: number
    title?: string
    description?: string
    closable?: boolean
    center?: boolean
    closeText?: string
    showIcon?: boolean
    html?: string
  }

  export interface FriendLink {
    nickname: string
    des: string
    url: string
    avatar: ThemeableImage
  }

  export interface FriendConfig {
    list: FriendLink[]
    /**
     * 是否随机展示
     * @default false
     */
    random?: boolean
    /**
     * 是否限制展示数量（超出自动切换）
     */
    limit?: number
    /**
     * 滚动速度(ms)，设置为 0 不滚动直接截取
     * @default "动态计算"
     */
    scrollSpeed?: number
    /**
     * 自定义展示标题，支持SVG + 文字
     * @default '🤝 友情链接'
     */
    title?: string
  }

  export interface UserWork {
    title: string
    description: string
    time:
    | string
    | {
      start: string
      end?: string
      lastupdate?: string
    }
    status?: {
      text: string
      type?: 'tip' | 'warning' | 'danger'
    }
    url?: string
    github?:
    | string
    | {
      owner: string
      repo: string
      branch?: string
      path?: string
    }
    cover?:
    | string
    | string[]
    | {
      urls: string[]
      layout?: 'swiper' | 'list'
    }
    links?: {
      title: string
      url: string
    }[]
    tags?: string[]
    top?: number
  }
  export type SearchConfig =
    | false
    | PagefindConfig

  export interface UserWorks {
    title: string
    description?: string
    topTitle?: string
    list: UserWork[]
  }
  export type ThemeColor =
    | 'vp-default'
    | 'vp-green'
    | 'vp-yellow'
    | 'vp-red'
    | 'el-blue'
    | 'el-yellow'
    | 'el-green'
    | 'el-red'
  export interface BlogConfig {
    blog?: false
    locales?: Record<string, Omit<BlogConfig, 'locales' | 'pagesData' | 'search' | 'popover' | 'RSS'> & { pagesData?: PageData[] }>
    /**
     * 展示日期格式化
     */
    formatShowDate?: FormatShowDate
    /**
     * 内置一些主题色
     * @default 'vp-default'
     * 也可以自定义颜色，详见 https://theme.sugarat.top/config/style.html#%E4%B8%BB%E9%A2%98%E8%89%B2
     */
    themeColor?: ThemeColor
    pagesData: PageData[]
    /**
     * @deprecated 请使用 VitePress 官方 srcDir 替代
     *
     * @doc https://vitepress.dev/zh/reference/site-config#srcdir
     */
    srcDir?: string
    author?: string
    hotArticle?: HotArticle | false
    home?: HomeBlog
    /**
     * 本地全文搜索定制
     * 内置pagefind 实现，
     * VitePress 官方提供 minisearch 实现，
     * 社区提供 flexsearch 实现
     */
    search?: SearchConfig
    /**
     * 配置评论
     * giscus: https://giscus.app/zh-CN
     * artalk: https://artalk.js.org/
     */
    comment?: CommentConfig | false
    /**
     * 侧边栏展开/收起配置
     */
    sidebar?: SidebarConfig
    /**
     * 阅读文章左侧的推荐文章（替代默认的sidebar）
     */
    recommend?: RecommendArticle | false
    article?: ArticleConfig
    /**
     * el-alert
     */
    alert?: Alert
    popover?: AnnouncementOptions
    /**
     * 图片预览插件配置
     */
    imagePreview?: ImagePreviewOptions
    friend?: FriendLink[] | FriendConfig
    authorList?: Omit<FriendLink, 'avatar'>[]
    /**
     * 启用 [vitepress-plugin-tabs](https://www.npmjs.com/package/vitepress-plugin-tabs)
     * @default true
     */
    tabs?: boolean
    works?: UserWorks
    /**
     * https://mermaid.js.org/config/setup/modules/mermaidAPI.html#mermaidapi-configuration-defaults for options
     * @default false
     */
    mermaid?: any
    /**
     * 设置解析 frontmatter 里 date 的时区
     * @default new Date().getTimezoneOffset() / -60
     * @example 8 => 'UTC+8'
     */
    timeZone?: number
    /**
     * 启用RSS配置
     */
    RSS?: RSSOptions | RSSOptions[]
    /**
     * 首页页脚
     */
    footer?: Footer | Footer[]
    /**
     * 文章作者，标签等信息插入位置
     * @default 'h1'
     */
    docMetaInsertSelector?: string
    /**
     * 文章作者，标签等信息插入位置
     * @default 'after'
     */
    docMetaInsertPosition?: 'before' | 'after'
    /**
     * 配置内置的 markdown-it-task-checkbox 插件，设置 false 则关闭
     * 详见 https://github.com/linsir/markdown-it-task-checkbox
     * @default true
     */
    taskCheckbox?: TaskCheckbox | boolean
    /**
     * 支持 markdown 时间线语法，在 vitepress 中使用 markdown 渲染时间线（时间轴）样式。
     * 详见 https://github.com/HanochMa/vitepress-markdown-timeline
     * @default true
     */
    timeline?: boolean
    /**
     * 支持 markdown `::: card` 容器语法，用于展示产品/项目卡片列表；设 false 关闭。
     * 亦可传对象以配置 GitHub 时间自动展示：
     * - `showCreated`: 是否展示 GitHub 仓库创建时间（default true）
     * - `showUpdated`: 是否展示 GitHub 仓库最后更新时间（default true）
     * @default true
     */
    productCard?: boolean | ProductCardOptions
    /**
     * 回到顶部
     * @default true
     */
    backToTop?: boolean | BackToTop

    /**
     * l2d-widget 的 createWidget 方法的配置选项
     * 详见 https://github.com/hacxy/l2d-widget
     */
    oml2d?: Oml2dOptions
    homeTags?: boolean | HomeTagsConfig
    buttonAfterArticle?: ButtonAfterArticleConfig | false
    /**
     * 是否开启深色模式过渡动画
     * @reference https://vitepress.dev/zh/guide/extending-default-theme#on-appearance-toggle
     * @default true
     */
    darkTransition?: boolean
    /**
     * 渲染时替换图片地址
     */
    imageStyle?: ImageStyleConfig
    /**
     * 自定义文章封面图的提取规则
     * - Array 形式：额外扫描指定标签的属性作为图片来源
     * - Function 形式：接收文档内容，返回封面地址（返回空或抛错时回退到默认提取）
     */
    coverRule?: CoverRule
    groupIcon?: {
      customIcon: Record<string, string>
    } | false
  }

  export type FormatShowDate = {
    /**
     * 刚刚
     */
    justNow?: string
    /**
     * 秒前
     */
    secondsAgo?: string
    /**
     * 分钟前
     */
    minutesAgo?: string
    /**
     * 小时前
     */
    hoursAgo?: string
    /**
     * 天前
     */
    daysAgo?: string
    /**
     * 周前
     */
    weeksAgo?: string
  } | ((date: Date | string) => string)
  export interface BackToTop extends BackToTopPluginOptions {
  }

  export interface ProductCardOptions {
    /**
     * 是否展示 GitHub 仓库创建时间
     * @default true
     */
    showCreated?: boolean
    /**
     * 是否展示 GitHub 仓库最后更新时间
     * @default true
     */
    showUpdated?: boolean
  }

  export interface TaskCheckbox {
    disabled?: boolean
    divWrap?: boolean
    divClass?: string
    idPrefix?: string
    ulClass?: string
    liClass?: string
  }

  export type RSSOptions = RSSPluginOptions

  export interface FooterItem {
    text: string
    link?: string
    icon?: boolean | string
  }

  export interface Footer {
    /**
     * 自定义补充信息（支持配置为HTML），在内置的 footer 上方
     */
    message?: string | string[]
    /**
     * 自定义补充信息（支持配置为HTML），在内置的 footer 下方
     */
    bottomMessage?: string | string[]
    /**
     * 自定义补充信息（支持配置为HTML），紧随内置的后方
     */
    list?: string | string[] | FooterItem | FooterItem[]
    /**
     * 是否展示主题版本信息
     */
    version?: boolean | {
      name?: string
      link?: string
      icon?: boolean | string
    }
    /**
     * copyright
     */
    copyright?: string | {
      message: string
      link?: string
      icon?: boolean | string
    }
    /**
     * ICP 备案信息
     */
    icpRecord?: {
      name: string
      link: string
      icon?: boolean | string
    }
    /**
     * 公安备案信息
     */
    securityRecord?: {
      name: string
      link: string
      icon?: boolean | string
    }
  }
  export interface Config extends DefaultTheme.Config {
    blog?: BlogConfig
  }
  export interface HomeConfig {
    /**
     * @deprecated
     * 此方法已经废弃，这个定义将在未来某一刻被移除，请为 inspiring 配置数租来实现相同的效果
     */
    handleChangeSlogan?: (oldSlogan: string) => string | Promise<string>
  }
  export interface ButtonAfterArticleConfig {
    openTitle?: string
    closeTitle?: string
    content?: string
    icon?: 'aliPay' | 'wechatPay' | string
    /**
     * 按钮尺寸
     * @default 'default'
     */
    size?: 'small' | 'default' | 'large'
    /**
     * 默认展开
     * @default false
     */
    expand?: boolean
  }

  export interface ReplaceRule {
    /**
     * 匹配规则
     */
    rule: string | RegExp
    /**
     * 直接追加后缀
     */
    suffix?: string
    /**
     * 替换函数或字符串(优先级高于 suffix)
     */
    replace?: string | ((match: string) => string)
  }
  export interface ImageStyleConfig {
    /**
     * 首页封面预览图
     */
    coverPreview?: ReplaceRule | ReplaceRule[]
  }

  export interface CoverRuleItem {
    /**
     * 标签名，如 img-auto-parallax
     */
    element: string
    /**
     * 用于提取图片地址的属性名，如 src
     */
    attr: string
  }
  export type CoverRule = CoverRuleItem[] | ((content: string) => string | undefined)

  export interface HomeTagsConfig {
    /**
     * 自定义标题，支持SVG + 文字
     * @default '🏷 标签'
     */
    title?: string
    /**
     * 首页标签默认展示数量，超出部分折叠
     * @default 999
     */
    limit?: number
    /**
     * 标签排序方式
     * desc: 降序
     * asc: 升序
     * normal: 不排序 (默认)
     * @default 'normal'
     */
    sort?: 'desc' | 'asc' | 'normal'
    /**
     * 是否显示文章数量
     * @default false
     */
    showCount?: boolean
  }
}
