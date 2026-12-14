# 小EI：随时可问的学习助手

日期：2026-12-08
范围：全局悬浮入口、对话面板、错误与无 key 状态。
状态：已实现（未发布）。后续扩展（选中、page tools）不在本次范围。

## 目标

给 Echo Loop 加一个随时可召唤的英语学习助手「小EI」，当前只做最小闭环：

1. 任何页面右下角有一个圆形的「小EI」入口图标。
2. 点开是一个对话框：自由输入，流式展示回答。
3. 面板不落盘，关掉就清空；它不是聊天产品，是 helper。
4. 现有练习页的手机 sticky 操作行不能被遮挡。

## 参考

- [Apple HIG · Popovers](https://developer.apple.com/design/human-interface-guidelines/popovers)：
  宽屏用锚定的非模态 popover，窄屏改用 sheet。桌面浮层不挡课文，手机底部 sheet。
- [Material Design 3 · Bottom sheets](https://m3.material.io/components/bottom-sheets/overview)：
  compact 宽度（<600dp）用底部 sheet；输入区固定在 sheet 底部。
- [W3C ARIA APG · Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog/)：
  模态对话框需要焦点收束；本面板是非模态，因此只做 Esc 关闭、焦点回到触发点，
  不做 focus trap。
- [WCAG 2.2 · 2.4.3 / 2.5.8](https://www.w3.org/TR/WCAG22/)：焦点顺序可见；
  触控目标按仓库约定做到 44×44。
- [Material Design 3 · Extended FAB](https://m3.material.io/components/extended-fab/overview)：
  FAB 是屏幕上的主操作；只有「文字标签能帮助理解动作」时才用带文字的 extended FAB。
  小EI 是次级入口，所以用 48px 的圆形图标按钮，不带文字。
- [Intercom Messenger launcher](https://intercom.help/fin4all/en/articles/10697253-customize-the-fin-messenger)：
  launcher 是一个圆形气泡，品牌名和介绍放在打开的 Messenger 里；文字版 launcher
  只在需要解释意图的页面才用。这里同样让面板标题承担命名。

## 决定

### 1. 一个常驻图标 + 一个非模态面板

入口是右下角的 48px 圆形按钮，里面只有一个星芒图标：不写「问EI」这类动宾短语，
按钮上也不放名字。名字由两处承担——悬停提示（`title`）和面板标题「小EI」，
读屏则读 `aria-label="打开小EI"`。图标按钮比文字气泡安静，不会和练习页的主操作
抢注意力；点开一次之后，名字在面板里就一直可见。

面板在桌面是 380px 浮层，在手机上变成底部 sheet。关掉面板时图标回来，
并把焦点还给图标。

手机上的键盘是 Obsidian 自己叠加上去的：它不缩 WebView，而是把键盘高度写进
`--keyboard-height`（`body.is-mobile .app-container { max-height: calc(100vh - …) }`）。
另外 Obsidian 的 `.workspace-leaf` 带 `contain: strict`，`position: fixed` 会被它
当成包含块，而 leaf 的高度已经扣掉了键盘——如果再用键盘高度去抬面板就会抬两次。
所以面板和入口都 portal 到 `document.body`，让 fixed 重新相对视口。
portal 的根节点保持零尺寸：Obsidian 给 `body.is-frameless > .app-container ~ *`
统一写了 `-webkit-app-region: no-drag`，一个铺满窗口的 portal 根节点会把 macOS
标题栏的拖拽区整个盖掉，Echo Loop 打开时窗口就拖不动了；而 `pointer-events: none`
并不能豁免 app-region。入口与面板各自 fixed 到视口，不需要根节点占位。
sheet 的底部偏移读这个变量（再用 `visualViewport` 兜底），而不是按 `100dvh`
自己算键盘：

- 键盘收起：56% 屏高、最高 440px 的半屏 sheet，上面还能看到课程；
- 键盘弹出：sheet 高度基本不变，整体被抬到键盘上方，并用
  `max-height: calc(visible - 24px)` 保证永远不会超出可见区域；
- 手机上打开面板不自动 focus，避免键盘立刻弹出、sheet 在用户看清之前就变形；
  点输入框再弹键盘；
- 顶部只留标题和关闭按钮，副标题在手机上隐藏，减少 chrome；
- Obsidian 的浮动底部导航栏会盖住插件内容：`useMobileInsets` 实测导航栏的覆盖量并
  写成 `--el-safe-bottom` / `--el-keyboard-height`，页面 padding、练习的 sticky
  操作行、入口和 sheet 都整体上移（`src/styles/safe-area.css`；为什么不能用
  `--navbar-height` 推算见 `docs/design/mobile-insets.md`）；
- 入口按设备缩放：手机/触屏小设备 48px，iPad 竖屏 56px，iPad Pro 级宽度 64px，
  桌面保持 48px（`@media (pointer: coarse) and (min-width: …)`）。

放弃：新建一个 Obsidian leaf（侧栏对话）。它会和当前页面争夺空间，用户还要
在两侧之间来回看；也放弃居中模态框——它会挡住正在读的句子。

### 2. 对话只在内存里

`useChat` 的 messages 只存在组件状态里；关闭 leaf、插件重载即消失。面板关闭
再打开会保留本次会话，符合"随时问"的连续感，但不产生任何 vault 写入。

放弃：写 `EnglishLearning/ai/*.jsonl`。helper 的定位不需要历史，落盘会带来同步
冲突和"要不要删记录"的问题。

### 3. 客户端直接跑 agent loop，不用服务端

用 AI SDK 的 `ToolLoopAgent` + `DirectChatTransport`：模型调用、流式、循环都在
WebView 内完成，API key 依旧只在本机。transport 每次请求重建 agent，所以在设置
里换了 key 或模型，下一次提问就生效。

放弃：自建 `/api/chat` 路由。插件没有服务端，加一个会破坏"key 不入 vault、
请求不经过第三方"的现有边界。

### 4. UI 手写 BEM，不引入 AI Elements/Tailwind

AI Elements 是 shadcn/Tailwind 的 copy-paste pattern。插件 `styles.css` 全局注入，
Obsidian 的全局规则是 unlayered，而 Tailwind 默认把 utility 放进 cascade layer——
unlayered 优先，`button:not(.clickable-icon)` 会盖掉 `.bg-primary`。要引入就得整个
面板走 shadow DOM，等于第二套样式体系。

采用：三个小组件（气泡、消息、输入行）+ 现有 tokens；只借 AI Elements 的交互
细节（Enter 发送、Shift+Enter 换行、IME 组字保护、吸底滚动、停止/重试）。

放弃：在插件里跑 Tailwind preflight；它会污染 Obsidian 其他界面。

### 5. 先只做流式，不做非流式 fallback

按当前决策，`fetch` + SSE 失败就直接报错并允许重试；以后需要时在
`createAskTransport` 里加一条 `requestUrl` 回落，UI 不用改。

### 6. 不给模型页面上下文

本次不做 `readPage` 工具，所以 system prompt 明确写"你看不到用户正在看的句子，
需要就请用户贴过来"，避免模型编造"我看到这句"。

## 未验证 / 已知限制

- iPhone 上 WKWebView 的 SSE 分块和键盘遮挡需要真机走一遍；`usePanelViewport`
  已按 Obsidian 的 `--keyboard-height` 和可见区域处理，但 iOS 版本差异仍可能出问题。
- 自建 OpenAI 兼容网关如果不返回 CORS 头，流式会失败；目前只给错误提示。
- 回答用 `react-markdown` + `remark-gfm` 渲染（列表、行内代码、代码块、引用、表格），
  没有语法高亮；不渲染原始 HTML，链接改为在系统浏览器打开。
- 流式过程中用 `remend` 补全未闭合的 `**`、行内 code 和链接（Streamdown 用的同一个
  库）；完整回答不做改写。
