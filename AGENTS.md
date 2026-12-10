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
