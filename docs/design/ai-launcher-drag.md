# 小EI 入口可拖动

日期：2026-12-09
范围：右下角小EI 启动按钮（`src/app/ai/AiBubble.tsx`）。

## 目标

课程正文、波形和练习卡片都在应用内容区里铺开，右下角的固定按钮在窄 leaf 或
长句子上会盖住正文。让用户能把它拖开，但**不记忆位置**：重载后回到默认角落，
不引入第二份偏好设置，也不和 Obsidian 的窗口/键盘布局打架。

## 依据

- 拖动必须有一个不用拖动的替代路径，否则违反
  [WCAG 2.5.7 Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements)；
  实现上给 `Shift + 方向键` 微调，满足
  [G219](https://www.w3.org/WAI/WCAG22/Techniques/general/G219) 的思路。
- 平台没有「可拖动浮动按钮」的原生模式：Material 的 FAB 与 Apple HIG 都没有
  拖动定位语义，因此这是一个必须自定义的交互，按 AGENTS §1 记录理由。
- 同类产品把「固定浮标挡住内容」当作真实投诉，提供自定义/可拖动入口：
  [Intercom Community · draggable launcher](https://community.intercom.com/inbox-9/capability-to-make-the-intercom-icon-draggable-for-user-customized-positioning-7197)、
  [Glide · Intercom 按钮位置不可改](https://help.glideapps.com/en/articles/9980457-my-intercom-button-does-not-change-position-on-my-mobile-app-version)。
- 底部安全区、键盘和练习操作行的测量沿用
  [mobile-insets.md](mobile-insets.md)，不重复实现。

## 决策

1. **位置 = 相对 CSS 角落的偏移**。默认位置仍由 CSS 决定（安全区、键盘、
   练习页上移），拖动只写两个自定义属性 `--el-ai-dx/--el-ai-dy`，用
   `translate` 应用。这样切换断点/尺寸时不会把媒体查询抄一份到 JavaScript。
2. **只在本会话内保留**。偏移存在 `AiHost` 的 state 里：打开/关闭面板不丢，
   重载插件回到默认角落。用户明确要求「不需要持久化新位置」。
3. **拖动不是点击**。指针移动超过 4px 才算拖动；拖动结束后浏览器仍会补发
   click，用一次性标记吞掉，避免「拖一下却打开了面板」。
4. **不越界**。拖动和键盘微调都按当前可视区域（`visualViewport`）夹取，留
   8px 边距和底部安全区；窗口缩放/旋转后重新夹取。
5. **键盘可达**。按钮获得焦点后 `Shift + 方向键` 每次移动 16px；说明写在
   tooltip 里，不额外占界面。
6. **面板位置不变**。桌面仍从右下角弹出（非模态面板），手机仍是半屏 sheet；
   拖动只移动启动按钮，不移动对话面板。和 Intercom 一类「自定义启动器 + 固定
   对话窗」的行为一致。
7. 指针捕获 + `touch-action: none`：手指移出按钮仍能继续拖动，且不会把页面
   一起滚动；拖动中取消过渡动画，跟手不滞后。

## 未采用

- **持久化到 localStorage**：用户不需要；也多一份要和断点、安全区同步的状态。
- **写 `left/top` 绝对定位**：要覆盖各断点的 `right/bottom` 和 `is-raised`，
  选择器权重容易失控，且窗口变化后语义变模糊。
- **长按进入拖动模式**：多一步、不可见，触屏还和文本选择冲突。
- **整个面板跟随按钮**：面板是半屏 sheet/非模态窗，跟随后会跑到屏幕外。
- **拖动后自动记忆并跨设备同步**：位置是设备布局问题，同步到手机/平板没有意义。

## 风险与取舍

- 自定义交互没有平台先例：靠 tooltip、`grab/grabbing` 光标和拖动阈值补足可
  发现性；拖回即可恢复，重载也会复位。
- 拖动可以把按钮放到练习操作行上：这是用户的显式动作，且随时能拖开；默认位
  置仍然避开操作行。
- 键盘微调需要先聚焦按钮；不额外占用 tab 顺序（按钮本来就在 tab 顺序里）。

## 参考

- [WCAG 2.5.7 Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements)
- [WCAG G219 · alternative for dragging movements](https://www.w3.org/WAI/WCAG22/Techniques/general/G219)
- [Intercom Community · draggable launcher](https://community.intercom.com/inbox-9/capability-to-make-the-intercom-icon-draggable-for-user-customized-positioning-7197)
- [Glide · Intercom launcher position on mobile](https://help.glideapps.com/en/articles/9980457-my-intercom-button-does-not-change-position-on-my-mobile-app-version)
- 既有记录：[mobile-insets.md](mobile-insets.md)、[ask-ei.md](ask-ei.md)
