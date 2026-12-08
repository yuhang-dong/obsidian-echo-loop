# 手机：底部安全区与键盘

练习页、小EI 入口和 sheet 都要知道"视口底部还有多少不能用的地方"。这份记录说明
为什么这件事不能靠 Obsidian 的 CSS 变量算，而是改成了实测。

## 问题

iPhone 上键盘弹起时，练习卡片底部的操作行（`↻` / 上一句 / 检查 / 下一句）跳到卡片
顶部，盖住"第 N 句 + 进度条 + 再听一遍"，整块界面看起来是坏的；小EI 入口同时浮在
屏幕中间，正好压在语音输入按钮上。

## 根因

`safe-area.css` 用 `--el-safe-bottom = max(env(safe-area-inset-bottom),
var(--navbar-height) + var(--navbar-bottom-offset))` 预留底部空间。

Obsidian 的浮动底部导航栏**会跟着键盘一起上移**，它的高度变量在键盘打开时把键盘也算
了进去。实测这组值在 iPhone 上约 406px（屏幕 956、键盘 333），于是：

- 操作行 `position: sticky; bottom: 406px`，而 `.view-content` 的可视底边本来就已经
  在键盘上方（leaf 高度扣掉了键盘），于是被顶到卡片顶端；
- 入口 `bottom: 406 + 88px`，浮到屏幕中间。

两个现象的数字互相印证：`623 - 406 ≈ 213`（操作行底边）和 `956 - 406 - 88 ≈ 462`
（入口底边）。

## 参考

- [Obsidian 论坛：iOS 底部到底该留多少空间](https://forum.obsidian.md/t/ios-mobile-take-advantage-of-empty-space-at-bottom/121784)
  —— 结论是"高度必须实测"：`.mobile-navbar` 在 `is-floating-nav`、`auto-full-screen`、
  流式布局、`is-hidden-nav` 四种状态下覆盖的区域都不一样；作者用
  `.workspace-split.mod-root` 的底边减去导航栏静止位置，并明确写"键盘打开时跳过测量，
  因为浮动栏会跟着键盘上移"。本文的实现按这条做。
- [react-ios-keyboard-pin](https://www.npmjs.com/package/react-ios-keyboard-pin#bug-2--the-buttons-in-your-pinned-bar-dont-work)
  —— 同时给出第二条结论：iOS 上点按钮会夺走输入框焦点、收起键盘，`pointerdown` 里
  `preventDefault()` 是标准修法，且 `click` 仍会触发。
- [Apple HIG：虚拟键盘](https://developer.apple.com/design/human-interface-guidelines/virtual-keyboards)
  —— 键盘弹出时内容需要避让，键盘上方的操作应当保持在键盘之上，而不是随页面滚走。
- [WCAG 2.2 · 2.5.8 目标尺寸](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
  —— 底部操作行按钮保持 ≥44px，即使被压缩到键盘上方也不缩小。

## 方案

1. `src/app/mobileInsets.ts` 把测量拆成纯函数 `resolveMobileInsets` 和 DOM 读取
   `readInsets`：
   - `keyboard`：Obsidian 的 `--keyboard-height`；
   - `safeArea`：一个零宽探针元素，`height: env(safe-area-inset-bottom)`，用布局量而
     不是解析 CSS 字符串；
   - `navbar`：`.mobile-navbar` 相对 `.workspace-split.mod-root` 底边的覆盖量，用
     transform 还原"静止位置"，`display: none` / 不可见 / 整条落在键盘后面都算 0。
   - 规则：键盘收起 → `max(safeArea, navbar)`；键盘打开 → `max(0, navbar - keyboard)`，
     也就是只预留导航栏真正盖在键盘上方的那一段。键盘本身不算 clearance，因为 leaf
     已经结束在键盘上方。
2. `src/app/useMobileInsets.ts` 在 `App` 里挂一次，把结果写到根元素的
   `--el-safe-bottom` / `--el-keyboard-height`；`safe-area.css` 只消费这两个值，
   小EI 面板（portal 到 `body`）也继承同一份。
3. 练习页操作行 `bottom: calc(var(--el-safe-bottom) + 6px)`；小EI 入口
   `bottom: calc(var(--el-safe-bottom) + var(--el-keyboard-height) + 16px)`，
   练习页（`is-raised`）再加 88px，停靠在操作行上方。
4. 操作行按钮在 `pointerdown` 里拒绝焦点转移，并在需要时把焦点还给答案框：
   `src/app/practice/DictationActions.tsx`。答案框本来没有焦点时，点击不会把键盘
   叫起来——手机上只是点"下一句"不该弹键盘。

放弃：继续用 `--navbar-height` 推算。它的语义随键盘变化，任何常数或 `calc()` 都会
在某个状态下错；也放弃把操作行改成 `position: fixed`——`.workspace-leaf` 的
`contain: strict` 会让 fixed 相对 leaf 定位，键盘开合时又要自己算一遍。
放弃 `interactive-widget=resizes-content`：iOS 不支持。

## 验证

`.tmp/mobile-harness`（不入库）用 440×956 的 iframe 复刻 Obsidian 的
`.workspace-split.mod-root` / `contain: strict` 的 leaf / 跟随键盘上移的
`.mobile-navbar`，并设 `--keyboard-height: 333px`、`--navbar-height: 383px`：

- 旧 CSS：操作行被顶到卡片顶端，和用户截图一致；
- 新方案（导航栏可见）：`navbar - keyboard = 72`，操作行停在导航栏上方；
- 新方案（键盘打开时导航栏 `display: none`）：`bottom = 0`，操作行贴着键盘；
- 键盘收起：`bottom = 72`，操作行在小EI 入口上方、导航栏之上。

真机上仍需要确认两件事：导航栏在键盘打开时到底是隐藏还是上移（两种都能正常显示，
只是间隙不同），以及 `pointerdown` 的焦点保持在 iOS WebView 里是否生效。
