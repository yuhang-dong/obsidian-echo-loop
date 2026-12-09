# 课程详情：练习 / 内容 两个页签

日期：2026-12-09
范围：课程库 → 课程详情（练习、内容两个 tab）。

## 目标

课程详情现在把「练习方式」放在句子列表**上面**，但 76 句的课程仍然要滚很久
才能回看某一句；同时「我上次练到哪」和「这段原文是什么」是两件不同的事。
把句子列表挪进独立的「内容」页签，让练习入口始终在第一屏，同时保留先熟悉
再练习的路径。

## 依据

- 页签是「同一对象的不同视图」，不是导航层级：
  [WAI-ARIA APG · Tabs Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)；
  [Chrome · Tabbed interfaces](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-components/tabs)
  建议面板可即时渲染时「选择跟随焦点」，省一次按键，和原生单选组一致。
- 已有的详情页目标没变：先看到内容，再主动开始练习
  （[lesson-detail.md](lesson-detail.md)、[practice-modes.md](practice-modes.md)）。
- 状态与动作的层级沿用练习列表：一行一个动作、状态用文字
  （[GOV.UK · Task list](https://design-system.service.gov.uk/components/task-list/)）。
- 触控目标 ≥ 44px、焦点可见、键盘可达：
  [WCAG 2.2](https://www.w3.org/TR/WCAG22/)。

## 决策

1. **两个页签：练习、内容**。默认「练习」；保存/更新后的落点仍在练习 tab。
   「内容」标签旁显示句数，长课程一眼可见。
2. **页签是视线层级，不是新路由**。不新增页面、不改返回按钮；返回仍是
   「← 课程库」，编辑仍是同一层。
3. **页签条吸顶**。内容列表很长，页签保持可达；吸顶条用不透明
   `--background-primary`，避免正文从下面透出来。
4. **音频元素留在页签外**。切 tab 不重建 `<audio>`，整课播放/单句播放的
   状态不中断；内容 tab 只是渲染句子列表。
5. **指南跟着练习走**。三行说明留在练习 tab，并把第一句改成「到『内容』里
   逐句听、看中文」，让两个 tab 的关系在文案里说清。
6. **空课程不分叉**：练习 tab 仍显示禁用的练习行和原因；内容 tab 才显示
   「这节课还没有句子」。
7. **键盘**：左右方向键切换、Home/End 跳到首尾，选择跟随焦点；页签按钮
   44px 高，焦点环 2px accent。页签面板不强制加 `tabindex`（面板内有可聚焦
   元素）。

## 未采用

- **折叠式「课程内容」区块**：仍会把练习入口往下推，只是把滚动换成点击。
- **桌面双栏（左内容 / 右练习）**：Obsidian leaf 常见宽度 500–700px，双栏
  正文每行过短；窄屏还得退回上下堆叠，等于两套布局。
- **内容独立成页**：丢掉「先熟悉再练习」的上下文，返回层级也变复杂。
- **把页签做成卡片内的分段控件**：会和卡片、列表的圆角/边框打架，吸顶也不
  自然。
- **默认打开「内容」**：回访用户的主要目的是练；内容随时可切。

## 风险与取舍

- 句子列表从「总是可见」变成「点一下可见」：用页签文案、句数徽标和指南
  第一句补偿；默认落点和保存提示不变。
- 吸顶条在极窄屏可能和顶部操作区挤在一起：页签条单独一行，不放进
  `.el-actions`。
- 切换 tab 不重置页面滚动位置：从内容深处切回练习，会停在页面原位置。目前
  练习 tab 较短，先不做滚动复位（避免额外的滚动跳动）。

## 参考

- [WAI-ARIA APG · Tabs Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)
- [Chrome · Tabbed interfaces](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-components/tabs)
- [GOV.UK · Task list](https://design-system.service.gov.uk/components/task-list/)
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- 既有记录：[lesson-detail.md](lesson-detail.md)、[practice-modes.md](practice-modes.md)
