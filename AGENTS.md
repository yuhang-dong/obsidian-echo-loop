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

### 1.1 mockup：一个需求一页

`docs/mockup.fig` 是评审画布，不是一张不断加长的流程海报。新需求要单独开页：

- **新需求新开一页**，命名 `<序号>. <需求名>`（例：`3. 反馈追问`）。页面第一屏是
  `00 标题`：需求一句话、日期、状态（设计稿 / 已实现）、范围，以及它和主流程的关系。
- **不改旧页**：已发布的流程页（`1. MLP`、`2. 课程详情 v2`）保持原样；需求实现后再
  回写主流程（新增画板 + 改动说明），旧画面不删，留作对照。
- **页内编号从 00 起**：`00 标题 → 01 流程 → 02… 关键画面 → … 状态与边界 → 取舍说明`，
  顺序固定，review 从左上读到右下；不和其他页共用编号。
- **画板是提案，文档是决定**：落地以 `docs/design/<slug>.md` 与代码为准；两边不一致
  时先改文档，再改代码。
- 画板沿用 Echo 变量与 44px 命中区；深色示意、标注可以用一次性色值，但在设计文档里
  写清它们只是示意。

### 1.2 界面自说明，不靠说明文字

界面先靠**结构、位置、状态和层级**把自己讲清楚；说明文字是最后手段，不是常规手段。

- **能用结构解决的，不用文案**：需要写「AI 不会改你的答案」，如果它根本没有写入口，就不写；
  需要写「这里可以点」，就把可点的东西做成按钮的样子。
- **一条提示进界面前，要同时满足三条**：① 用户会误解；② 误解有代价（丢数据、扣费、
  改记录、泄露）；③ 结构上消除不掉。缺一条就不放。
- **放在会发生这件事的地方**：按钮旁、操作后、那一屏里；不放面板页脚做通用声明，
  不在多个界面重复同一句。
- **禁止**：解释不可能发生的事；复述按钮已经说了的话；把设计意图写给用户看
  （「这是为了减少干扰」这类句子只属于 review）。
- **自检**：删掉这句话，用户会不会做错？不会 → 删；会 → 先看结构能不能消除，再考虑文案。

反例：曾把「追问只解释，不会改你的答案，也不会写进错题本」放在面板底部——追问没有写入口，
这句话描述的是不会发生的事，已删。

### 1.3 设计说明：数字标记 + 决定/取舍面板

说明文字不进产品界面；要讲「为什么这么设计」，用画板上的标记和一张面板。

- 屏幕上不写解释段落。需要指某个元素时，在画板上放 **20px 圆形数字标记**（Accent 底、
  白字 11、从 1 开始），贴在元素旁边。
- 同一页放一张 **「决定 / 取舍」面板**（例：`07 追问 · 取舍`、`15b v2 改动说明`）：
  每条一个编号，写「决定 → 为什么 → 依据/来源」，编号与屏幕标记一一对应。
- **一条决定一个标记**。对应不到具体元素的（数据边界、行为约定、成本），在面板里单独
  分组并写清「不对应画面编号」，不要在屏幕上硬凑标记。
- **标注不进布局**：标记是画板上的标注层，放在元素外侧（留白 / 覆盖层），用引线或对齐
  指向元素；禁止当作卡片、列表、工具栏的 flex 子项。它一旦参与布局，就会改掉真实界面的
  文字宽度、换行和按钮位置——画板看起来还在，界面已经不是你标的那个了。
- 面板只服务 review，它的文字不进产品；屏幕上的说明文字也一样。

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
- Obsidian 的全局 preflight（如 `button:not(.clickable-icon)`，特异度 0,1,1）
  会盖掉单类选择器。组件样式一律收进 `.el-app` 作用域（0,2,0 起），
  不要用 `!important` 解决覆盖问题。
- 删代码优先于加覆盖层；死样式随重构一起删。

## 3. React

- 函数组件 + hooks，一个文件一个主组件；组件只负责渲染与交互。
- 业务逻辑进 `core/` 或自定义 hook，且应可单测。
- 状态最小化：能推导的不存，状态就近，跨层用 props，确实需要再用 context。
- 不在 render 里做 IO 或副作用；副作用放 effect 或事件处理器，并返回 cleanup。
- 列表 key 用稳定 id，禁止用 index（除非列表静态不变）。
- 输入受控；错误就地展示；异步结果用 `aria-live` 宣告。
- 只用 `button` / `label` 等语义元素，不拿 `div` 当按钮。
- 不要默认 `useMemo` / `useCallback`；有测量或明确重渲染问题时再加。
- 组件不直接 import Obsidian API：通过 props 注入（`getConfig` 这类）。
- 禁止 `any`、非空断言；公共 API 显式类型；用联合类型而不是多个 boolean。
- 文件大小与拆分见 §4。

## 4. 文件拆分：拒绝单文件长代码

一个文件只承载**一个概念**：一个组件、一个 hook、一个纯模块、一个适配器、一个视图。
把 UI、状态、IO、常量、格式化全塞进一个文件是明确禁止的。

- **目标 ≤ 200 行；绝对上限 300 行。** 超过 300 行必须在文件头注释说明为什么
  不能再拆，并在 review 里讨论；不接受“先堆着”。
- 出现任一信号就必须拆：
  - 一个文件里有两种以上职责（渲染 + IO、状态 + 格式化、组件 + 常量表）；
  - 滚动两屏还找不到目标符号；
  - import 跨越三个以上目录，或超过 ~15 条；
  - 同一文件里出现第二个 `export function` 主入口。
- 按**关注点和功能**分目录，不按“common / utils / helpers”堆文件：
  - `src/app/` 视图与页面级组件；`src/core/` 纯逻辑；`src/styles/` 样式；
    平台相关代码留在 plugin 层（`main.ts`、`view.tsx`、`settings.ts`）。
  - 共享工具必须能用一句话说清用途；说不清就说明它该归到某个域里。
- 常量、类型、配置各自成文件；类型放 `types.ts` 或按域拆分。
- 测试与被测模块同名（`*.test.ts`），能和模块放在一起就不单开目录。
- 禁止把多个组件塞进一个文件，哪怕它们都很小；小文件放同一目录，不合并文件。
- 例外：生成的代码、lock 文件、vendored 第三方代码；在提交信息里注明。

## 5. TypeScript 与分层

- `core/` 是纯逻辑：不 import `obsidian`，不碰 DOM，可直接用 Node 跑测试。
- 平台能力（vault、keychain、请求）只在 adapter / plugin 层出现。
- 导出的函数写清参数与返回类型；错误不要空 catch，面向用户给出可操作信息。
- 文件命名：组件 `PascalCase.tsx`，hook `useX.ts`，其余 `camelCase.ts`。
- 新增依赖要说明理由和体积影响；能用标准库解决就不加依赖。

## 6. Obsidian 与移动端约束

- `manifest.json` 必须 `isDesktopOnly: false`；禁止顶层 `import 'node:…'`，
  否则移动端整个插件加载失败。
- 新 API 一律特性检测（如 `app.secretStorage`），旧版本要有 fallback。
- 密钥只进 keychain / 本机存储，**绝不写进 vault**。
- vault 只放可同步的数据；模型、缓存、派生文件不进 vault。
- 视图、事件监听、React root 在 `onunload` / `onClose` 里释放。
- 改动必须在 macOS 与 iOS/iPadOS 上各验证一次（至少手动走主链路）。

## 7. 质量门（每次提交前）

```bash
npm run check        # typecheck + file-size guard
npm run build
```

- 纯逻辑改动补单测（`node --experimental-strip-types` 或后续 test runner）。
- 手动清单：新建课程 → 练习一句 → 错误路径（无 key / 网络失败）→ 窄屏 → 深色。
- 不提交 `console.log`、调试开关、注释掉的代码。
- TODO 必须带原因和触发条件，不接受裸 TODO。
- `npm run check:size` 是硬门禁（> 300 行直接失败）；200–300 行会告警，
  review 时确认是否有必要。

## 8. Review 与提交

- **不要自行 commit**：除非用户明确要求，只改工作区，不执行 `git add`、
  `git commit`、`--amend` 或 `push`。把 diff 留给用户 review。
- 一个 commit 做一件事；重构与行为变更分开提交。
- diff 要能读懂：命名自解释，注释解释 why 而不是 what。
- 不做无关格式化；不顺手改别人的文件。
- 删除优于注释保留；三行重复优于过早抽象。
- 发现旧代码阻碍本次改动时：**直接重构**，行为保持不变，并在提交信息里写明
  `refactor: …` 与影响面。

## 9. 发版：一次做完整条链路

**「发版」「发 release」「发布」= 把整条链路做完**，不是跑一下本地脚本就交差。
`npm run release` 只是打包 `.release/*.zip`，它不会产生 GitHub Release；真正的发布
是 tag 触发 CI、再手动补 notes 并 publish。

发版时按顺序做完这七步，少一步都不算完成：

```bash
# 1) 质量门（先过，再谈发版）
npm run check

# 2) 更新 CHANGELOG.md：新版一节，写「变更 / 修复 / 设计」，对齐既有条目写法

# 3) bump（会跑 version-bump.mjs 同步 manifest.json / versions.json / docs/pilot/README.md）
npm version <x.y.z> --no-git-tag-version
git add package.json package-lock.json manifest.json versions.json docs/pilot/README.md
git commit -m "chore(release): <x.y.z>"

# 4) 推主线
git push origin main

# 5) 打 tag 并推（触发 .github/workflows/release.yml：校验 tag 与 manifest 一致 → 构建 → 建 draft release + 上传产物）
git tag <x.y.z>
git push origin <x.y.z>

# 6) 等 CI 跑完，确认 draft 与产物都在
gh run list --limit 3
gh release list --limit 3
gh release view <x.y.z> --json isDraft,assets

# 7) 填 notes 并正式发布（这一步最容易漏）
gh release edit <x.y.z> --draft=false --latest --notes-file <notes.md>
gh release view <x.y.z> --json name,isDraft,isPrerelease,assets
```

硬规则：

- **不许停在 draft**：CI 建的 release 默认是 draft、notes 为空，必须由你补 notes 并
  publish（`--draft=false --latest`），确认 `isDraft=false` 且成为 Latest 才算发完。
- **tag 必须等 manifest 版本一致**：`release.yml` 会校验 `manifest.json` 的 version，
  不一致直接失败；bump 与 tag 不能分开做。
- **线上 sha256 以 CI 为准**：`.release/` 里本地 zip 的 sha 与线上产物不同（不同机器
  构建），别把本地 sha 写进 release notes。
- **release notes** 用中文，四五条，讲清「改了什么 / 修了什么」，末尾指向
  `CHANGELOG.md` 与对应的 `docs/design/*.md`。
- 不发 `--draft=true` 半成品；不 force push 已推送的 tag。

授权范围：用户说「发版 / 发 release」时，即视为授权本节的 commit、push、tag 与
publish（覆盖 §8「不要自行 commit」的默认限制）；只改代码时仍然按 §8 办。

## 10. 例外

平台限制或第三方 API 限制导致无法遵守时：在代码旁注释原因，在 commit / PR 里
说明，仍然要保留可回退路径。
