# AGENTS.md

本仓库是「跑在 Obsidian 里的自有应用」：Obsidian 只提供运行时、WebView 和 vault，
产品体验由我们自己负责。任何 agent 或个人在改代码前必须先读本文件；与本文冲突的
既有代码视为待重构，而不是例外。

**总原则：production-level、可 review、clean & efficient。**
宁可多花一步重构，也不要留下“先这样，以后再改”。

---

## 1. UX 与设计：先检索，再设计

禁止凭感觉设计界面。任何新增或修改交互、布局、文案层级、空态/错误态之前：

1. **联网检索权威 guideline**，至少两个来源，并记录链接。
2. 明确写出：目标是什么、参考了哪条规则、采用或放弃了哪个方案、为什么。
3. 把这三行写进 commit message；非平凡改动另存 `docs/design/<slug>.md`。

优先来源（按场景选择，不是罗列）：

| 场景 | 来源 |
| --- | --- |
| iOS/iPadOS 手势、层级、导航 | [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines) |
| 组件、状态、排版、动效 | [Material Design 3](https://m3.material.io) |
| 可用性、表单、错误处理 | [Nielsen Norman Group](https://www.nngroup.com/articles) |
| 对比度、焦点、键盘、触控目标 | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |
| 文案与错误信息 | [GOV.UK Design System](https://design-system.service.gov.uk) |

硬性要求：

- 每个界面都要覆盖：空态、加载态、错误态、禁用态、深色/浅色、窄屏。
- 触控目标 ≥ 44×44 px；正文对比度 ≥ 4.5:1；键盘可达，焦点可见。
- 不发明没有先例的交互。必须自定义时，在 `docs/design/` 说明为什么现成模式不适用。
- 与 Obsidian 自身界面（设置页、视图头部）相邻时，chrome 跟随 Obsidian 习惯，
  应用内容区遵循上面选定的 guideline，并在设计记录里写明这个边界。

## 2. CSS：分文件 + BEM

- 样式放在 `src/styles/`，按关注点拆分：`tokens.css`、`base.css`、`layout.css`、
  `components.css`。`index.css` 只做 `@import`，由 esbuild 打包成 `main.css`，
  构建再产出根目录的 `styles.css`（Obsidian 只认这个名字）。
- 命名一律 BEM：`block__element--modifier`，块前缀 `el-`，小写 + 连字符。
  例：`.el-card`、`.el-lesson__title`、`.el-btn--primary`、`.el-op--missing`。
- 选择器最多两层；禁止用标签选择器命中组件内部；禁止 `!important`
  （覆盖 Obsidian 主题时必须就近注释原因）。
- 颜色、间距、圆角优先用 Obsidian 变量（`--text-normal`、`--background-secondary`…）；
  应用自己的常量进 `tokens.css`，不在组件里写魔法值。
- 状态用 `is-*`（`.el-card.is-busy`）；不要内联 style，除非值来自运行时计算。
- 命名表达语义而不是外观：`--danger` 而不是 `--red`。
- 删代码优先于加覆盖层；死样式随重构一起删。

## 3. React

- 函数组件 + hooks，一个文件一个主组件；单文件超过 ~200 行就按区块拆。
- 组件只负责渲染与交互；业务逻辑进 `core/` 或自定义 hook，且应可单测。
- 状态最小化：能推导的不存，状态就近，跨层用 props，确实需要再用 context。
- 不在 render 里做 IO 或副作用；副作用放 effect 或事件处理器，并返回 cleanup。
- 列表 key 用稳定 id，禁止用 index（除非列表静态不变）。
- 输入受控；错误就地展示；异步结果用 `aria-live` 宣告。
- 只用 `button` / `label` 等语义元素，不拿 `div` 当按钮。
- 不要默认 `useMemo` / `useCallback`；有测量或明确重渲染问题时再加。
- 组件不直接 import Obsidian API：通过 props 注入（`getConfig` 这类）。
- 禁止 `any`、非空断言；公共 API 显式类型；用联合类型而不是多个 boolean。

## 4. TypeScript 与分层

- `core/` 是纯逻辑：不 import `obsidian`，不碰 DOM，可直接用 Node 跑测试。
- 平台能力（vault、keychain、请求）只在 adapter / plugin 层出现。
- 导出的函数写清参数与返回类型；错误不要空 catch，面向用户给出可操作信息。
- 文件命名：组件 `PascalCase.tsx`，hook `useX.ts`，其余 `camelCase.ts`。
- 新增依赖要说明理由和体积影响；能用标准库解决就不加依赖。

## 5. Obsidian 与移动端约束

- `manifest.json` 必须 `isDesktopOnly: false`；禁止顶层 `import 'node:…'`，
  否则移动端整个插件加载失败。
- 新 API 一律特性检测（如 `app.secretStorage`），旧版本要有 fallback。
- 密钥只进 keychain / 本机存储，**绝不写进 vault**。
- vault 只放可同步的数据；模型、缓存、派生文件不进 vault。
- 视图、事件监听、React root 在 `onunload` / `onClose` 里释放。
- 改动必须在 macOS 与 iOS/iPadOS 上各验证一次（至少手动走主链路）。

## 6. 质量门（每次提交前）

```bash
npm run typecheck
npm run build
```

- 纯逻辑改动补单测（`node --experimental-strip-types` 或后续 test runner）。
- 手动清单：新建课程 → 练习一句 → 错误路径（无 key / 网络失败）→ 窄屏 → 深色。
- 不提交 `console.log`、调试开关、注释掉的代码。
- TODO 必须带原因和触发条件，不接受裸 TODO。

## 7. Review 与提交

- 一个 commit 做一件事；重构与行为变更分开提交。
- diff 要能读懂：命名自解释，注释解释 why 而不是 what。
- 不做无关格式化；不顺手改别人的文件。
- 删除优于注释保留；三行重复优于过早抽象。
- 发现旧代码阻碍本次改动时：**直接重构**，行为保持不变，并在提交信息里写明
  `refactor: …` 与影响面。

## 8. 例外

平台限制或第三方 API 限制导致无法遵守时：在代码旁注释原因，在 commit / PR 里
说明，仍然要保留可回退路径。
