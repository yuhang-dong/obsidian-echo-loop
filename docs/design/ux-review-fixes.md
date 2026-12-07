# UX review → P0 修复

日期：2026-12-07
范围：Library / Practice 两个视图，不改数据同步与 ASR 链路。

## 目标

修复会直接影响正确性与信任的四类问题：结果与输入不一致、没有退出路径、
删除不可逆且文案不完整、界面中英混杂；顺带补上无障碍与移动端门槛。

## 依据

- [Apple HIG · Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)：
  点击区域至少 44×44 pt。
- [WCAG 2.2 · 2.5.8 Target Size](https://w3c.github.io/wcag/understanding/target-size-minimum.html)：
  最小 24×24 CSS px（我们按 44 做，取更严的移动端标准）。
- [WCAG 2.2 · 4.1.3 Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)：
  异步结果用 `role="status"` 宣告。
- [NN/g · Confirmation Dialogs](https://www.nngroup.com/articles/confirmation-dialog/)：
  确认框只用于不可撤销操作，且必须说清后果；能撤销优于确认。
- [NN/g · Placeholders in Form Fields Are Harmful](https://www.nngroup.com/articles/form-design-placeholders/)：
  placeholder 不能替代 label。

## 决策

1. **结果锁定**：点击检查后禁用输入框；要改答案只能进入下一句或重新打开本课。
   理由：允许编辑会让分数与 diff 对应到旧输入，正确性无法保证。暂不做“重新检查”
   （需要区分 attempt 版本，留到 M2 之后）。
2. **看答案**：作为次级操作常驻，记录一次 `accuracy: 0, revealed: true` 的尝试，
   UI 显示“已显示答案”而不是 0 分，避免打击，也保留真实数据。
3. **删除**：改为行内确认，文案明确“课程和练习记录都会删除”。暂不做撤销
   （需要软删除或回收站，记入后续）。
4. **语言**：界面统一中文，学习内容保持英文；错误信息中文。品牌名保留在
   `manifest.json`，不进入界面。
5. **顺带修**：
   - 结果区加 `role="status"`；表单错误加 `role="alert"`。
   - 输入区改为 label + 持久提示（忽略大小写/标点）。
   - 空态加主按钮。
   - 粗指针设备按钮 `min-height: 44px`（桌面保持紧凑）。
   - Enter 提交（输入法组合中不触发），Shift+Enter 换行。

## 后续发现：按钮被 Obsidian preflight 覆盖

截图里主按钮呈原生灰底、只剩紫色 focus ring。原因是 Obsidian 的 app.css 用
`button:not(.clickable-icon)`（特异度 0,1,1）设置背景，而 `.el-btn--primary`
只有 0,1,0。修复：把按钮/输入规则收进 `.el-app` 作用域（0,2,0 起），
不使用 `!important`；规范已写进 AGENTS.md §2。

验证方式：用 headless Chrome 按上述 preflight 规则渲染构建产物，确认主按钮为
实心紫、ghost 透明、禁用态降透明度。该验证是一次性的级联检查，不把模拟截图
作为仓库资产（真实设备截图才入库）。

## 窄屏修正

390px 预览暴露了删除确认行与课程标题挤在一起。已在 `components.css` 加 600px
以下的布局：`.el-lesson` 允许换行，`.el-confirm` 占满整行、左对齐。桌面布局不变。

## 明确不做（留给后续）

- 撤销删除、软删除。
- 练习进度恢复、本轮总结、错句列表。
- 分数口径解释与 diff 图例（P1，下一批）。
- spacing / 颜色 token 化（P2）。
