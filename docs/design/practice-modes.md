# 课程的多练习模型（lesson → practices）

日期：2026-12-07
范围：课程详情 → 练习方式 → 单个练习；练习记录与进度。
状态：已实现（2026-12-07）。它取代 [lesson-detail.md](lesson-detail.md) 中
「主操作只有一个」和「详情页不做逐句完成状态」两条。
后续：2026-12-28 新增「预学 / 听力理解 / 讨论」三种模型辅助模式，标记为
`tracksProgress: false` 的一次性会话，不计入逐句进度；见
[prelearn-listen-discuss.md](prelearn-listen-discuss.md)。

## 目标

课程保存后，详情页要能回答两个问题：**这节课可以怎么练**、**我上次练到哪**。

当前只有听写，后面会加跟读、中译英、听音选句等。判断设计是否合格的标准是：
新增一种练习时，只改「练习本身」，不改课程库、详情页骨架、路由和存储格式。

## 改造前：为什么「开始听写」不符合目标

| 维度 | 现在 | 结论 |
| --- | --- | --- |
| 路由 | `Page` 的 practice 只有 `lesson`，没有练习类型（[App.tsx](../../src/app/App.tsx)） | 需要带 `kind` |
| 详情页 | 写死一个「开始听写」按钮，指南与保存提示都写「听写」（[LessonDetail.tsx](../../src/app/lesson/LessonDetail.tsx)） | 需要由练习目录渲染 |
| 运行器 | `Practice.tsx`（改造前）同时承担页面骨架、句子游标、输入、diff、提交、揭示答案 | 需要拆「外框 + 练习运行器」 |
| 记录 | `Attempt` 没有类型，所有练习写进 `practice/<lessonId>.jsonl`（[types.ts](../../src/types.ts)、[store.ts](../../src/platform/store.ts)） | 需要 `kind`，否则无法按类型统计 |
| 可用性 | 组件内临时算 `hasAudio`；没有地方声明「跟读需要音频和时间戳」 | 需要集中在练习目录 |
| 产品命名 | 课程库标题是「英语听写」 | 需要改成练习域命名 |
| 记录读取 | `loadAttempts` 从未被调用，练习数据目前只写不读 | 详情页应有进度 |

可复用的基础：详情页作为「先熟悉、再练习」的落点是对的；句子级音频和翻译足够
支撑多种练习；按课存 JSONL 的落点也已经有。问题是这一层下面全是单例硬编码。

## 目标模型

### 1. 练习定义：纯数据 + 可用性

```ts
// src/core/practice/catalog.ts
export type PracticeKind = 'dictation'
// 以后：| 'shadowing' | 'recall' | 'cloze'

export interface PracticeDefinition {
  kind: PracticeKind
  label: string   // 听写
  summary: string // 音频或中文提示，逐句输入并看差异
  /** 这门课缺少什么时返回原因；UI 禁用该行并展示原因。 */
  blockedBy(lesson: Lesson): string | null
}

export const PRACTICES: readonly PracticeDefinition[] = [ ... ]
export function practiceOptions(lesson: Lesson): PracticeOption[]
```

- 顺序即优先级：第一个可用项是详情页的主练习。
- `blockedBy` 是纯函数，可单测；UI 不自己判断音频/翻译。
- 听写的规则：有句子即可。没有音频时用中文提示，中文也为空时该句显示
  「本句没有中文提示」——这是现有行为，保留。
- 跟读的规则会是「有音频且每句有有效时间段」；中译英要求中文非空。新增类型
  只写自己的规则。

### 2. 记录：加一个类型字段，旧数据按听写解释

```ts
export interface AttemptBase {
  kind: PracticeKind
  at: string
  index: number
}

export interface DictationAttempt extends AttemptBase {
  kind: 'dictation'
  input: string
  accuracy: number
  ops: DiffOp[]
  revealed?: boolean
}

export type Attempt = DictationAttempt // 新练习加入时扩成联合
```

- 仍然是 `practice/<lessonId>.jsonl`，删课逻辑不变。
- 旧行没有 `kind`：`loadAttempts` 解析时默认 `dictation`，不回写文件。
- 评分口径不同的练习（例如跟读是自评/对齐分）用各自的 attempt 变体，不把
  所有东西塞进 `accuracy`。
- `index` 仍表示句子下标；整课型练习以后用独立字段表达，不复用 `-1`。

### 3. 进度：从记录推导，不新增存储

```ts
export interface PracticeProgress {
  kind: PracticeKind
  attempted: number      // 有记录的句子数
  total: number
  lastAccuracy?: number  // 最近一次非「看答案」的正确率
  lastAt?: string
}
```

详情页打开时 `loadAttempts(lesson.id)` 一次，按 `kind` 汇总。读失败不阻塞
练习，只显示「进度暂时不可用」并且仍然可以开始。

### 4. 路由与运行器注册

```ts
type Page =
  | ...
  | { name: 'practice'; lesson: Lesson; kind: PracticeKind }

const RUNNERS: Record<PracticeKind, ComponentType<PracticeRunnerProps>> = {
  dictation: DictationRunner,
}
```

`Record<PracticeKind, …>` 让「加了 union 成员却忘了运行器」直接编译失败。
外框（返回、练习标题、课程名）由 `PracticePage` 提供；句子进度和正文归
运行器，因为不同练习的进度单位可能不同。

### 5. 详情页

```
[标题 / 句数·时长·来源]        [← 课程库] [编辑] [▶ 播放整课]
（保存提示：课程已保存。先熟悉内容，再选择练习。）
（熟悉指南）
[练习方式]
  ┌────────────────────────────────────────────┐
  │ 听写                                     │
  │ 音频或中文提示，逐句输入并看差异          │
  │ 进行中 · 第 9/12 句                  [继续] │
  └────────────────────────────────────────────┘
[句子]  ← 可播放的熟悉列表
```

有历史但没有未完成 run 时，状态改为「已练 8/12 句 · 上次 82%」，动作是
「再练一次」；从未练过则是「尚未练习 / 开始」。

- 练习列表放在指南之后、句子列表之前：回访用户不用滚过 30 句才能开始；
  指南仍在最上面，保留「先熟悉」的意图。
- 一行一个练习：名称 + 一句说明 + 进度 + 单个动作。主练习用 primary 按钮，
  其余 secondary；不在一行里放两个同级按钮。
- 不可用的行不隐藏，显示禁用态和原因（「需要音频」），让用户知道可以
  通过编辑补内容。
- 没有句子时所有练习禁用，原因「课程还没有句子」；列表仍在，不做空态分叉。
- 练习列表加载进度时显示「进度统计中…」，并在读完 run 之前禁用开始，
  避免把已有的续练点覆盖成新 run；失败时显示一行非阻塞提示，仍允许开始。

### 6. 练习页

- 顶栏：`← 课程内容` + 练习名（听写）+ 句子进度 `第 3 / 12 句`。
- 正文和评分归运行器；共用提交记录入口（`store.appendAttempt`）。
- 结束回到详情页，并刷新进度。

### 7. 断点续练与完成次数（2026-12-07 补充）

```ts
interface PracticeRun {
  id: string
  lessonId: string
  kind: PracticeKind
  script: string    // 启动时的句子文本指纹，编辑英文后失效
  cursor: number    // 下一句要展示的下标
  startedAt: string
  updatedAt: string
  completedAt?: string
}
type PracticeState = {
  runs: Partial<Record<PracticeKind, PracticeRun>>
  completed: Partial<Record<PracticeKind, number>>
}
```

- 每个 `(lesson, kind)` 只保留最近一次 run，存
  `practice/<lessonId>.runs.json`；`cursor` 在每句检查/看答案后写入，
  离开时已经落盘。
- 详情页只有在 run 未完成、`cursor` 仍在范围内、且 `script` 与当前英文文本
  一致时才显示「继续」和「进行中 · 第 9/12 句」。否则按 attempts 显示
  「再练一次」或「开始」。
- 编辑英文会让指纹不匹配，旧 cursor 自动失效；只改翻译或时间戳不影响续练。
- 检查/看答案推进到最后一句时写 `completedAt`，cursor 置为句数，并把
  `completed[kind]` 加 1；「完成」按钮只负责返回，所以答完最后一句就离开
  也会计次。下一次开始覆盖成新 run，但完成次数保留。
- 一次 = 从头到尾走到最后一句；中途离开不计次，续练后练完算一次。
  跳过的句子不影响计次：完成次数只看有没有走到最后一句，「已练 X/Y 句」是
  覆盖率，两者各自独立（2026-12-09 明确）。
- 完成一轮后 run 写入 `completedAt`，不再续练；下一次「再练一次」从第 1 句
  重新开始。不提供按句「补练」：从中间开始的轮次会让下一轮从中途续，和
  「下次从第 1 句开始」冲突（2026-12-09）。
  同一次 finish 重复执行不会重复计数。
- 详情页在练习名旁显示「完成 N 次」；旧格式（run map）解析时，已完成的
  run 记为 1 次。
- 写入按队列串行，慢 vault 不会让旧 cursor 覆盖新的；写入失败只影响续练，
  练习本身继续。
- attempt 增加可选 `runId`，为以后按轮次统计留出字段。
- 只恢复到句子边界：半句输入和已提交结果不跨会话保存。

## 交互依据

- **选项要可见，不要藏进选择器。** 只有 2–3 种练习时，列表比「开始练习 →
  再选类型」少一步，也不需要用户记住有哪些类型。
  [NN/g · 10 Usability Heuristics, #6 Recognition vs. Recall](https://www.nngroup.com/articles/ten-usability-heuristics/)
- **一个区域只保留一个主按钮，其余降级。** 练习列表里听写用实心主按钮，
  其他类型用次级按钮。
  [NN/g · Button States](https://www.nngroup.com/articles/button-states-communicate-interaction/)
- **行内承载「名称 + 状态 + 单一动作」**，状态用文字而不是只靠颜色。
  [GOV.UK Design System · Task list](https://design-system.service.gov.uk/components/task-list/)
- **列表尾部的文字可以承载状态/元信息。**
  [Material Design 3 · Lists](https://m3.material.io/components/lists/guidelines)

未采用的方案：

- 一个「开始练习」再弹选择器：多一步、隐藏选项，选项少时不划算。
- 「内容 / 练习」两个 tab：把熟悉和练习切成两个上下文，和现有先看后练冲突。
- 课程库每行直接放多个练习按钮：表格列爆炸，窄屏不可用。
- 自动进入上次练习：行为不可预测，入口仍由用户点。
- 整行可点的任务列表：行里还有进度文字，整行按钮会带来嵌套交互与误触；
  保留行内单一按钮。

## 新增一种练习时需要改什么

1. `PracticeKind` 加成员。
2. `catalog.ts` 加定义与 `blockedBy`。
3. 如评分口径不同，`Attempt` 加变体；否则复用听写记录。
4. 新运行器 + `RUNNERS` 注册；运行器用 `usePracticeRun({ kind })` 接管续练。
5. 可用性/评分纯函数测试。

不需要改：`App.tsx` 的页面切换结构、课程库、详情页布局、Store 路径、
删课逻辑。

## 第二个练习：中译英（2026-12-09）

按上面那份清单加第二种练习，实际改动比清单多出三处，记在这里备下次参考：

1. **`PracticeDefinition` 多了 `indices(lesson)`**。中译英只练「有中文翻译」的句子，
   进度分母必须按这门练习自己的列表算，不能再用课程句数；`summarizePractice` 的
   第三个参数也从 `total: number` 改成 `indices: readonly number[]`。
2. **详情页的状态文字按练习分叉**：听写给上次正确率，中译英给「上次通过 / 上次需修改」，
   因为不存在一个有意义的百分比。
3. **运行器可能要模型**，所以 `PracticeRunnerProps` 增加了 `getApiKey / hasApiKey /
   openSettings`；不需要模型的运行器忽略它们就行。

清单里说「不需要改 App.tsx」这点仍然成立：路由和页面切换没动，只是把三个已有的
props 透传进练习页。判分与提示词见 [translate-practice.md](translate-practice.md)。

## 迁移步骤（建议顺序）

1. 练习目录 + 可用性纯函数 + 测试（无 UI 变化）。
2. `Attempt.kind`，`loadAttempts` 兼容旧行；听写写入 `kind`。
3. 路由带 `kind`；详情页主按钮从目录渲染（此时仍只有听写）。
4. `Practice.tsx` 拆成 `PracticePage` 外框 + `DictationRunner`，加注册表。
5. 详情页练习列表 + 进度汇总。
6. 文案从「听写」改为「练习」；课程库标题从「英语听写」改为「英语练习」。
7. 第二个练习到来时按上面的清单新增。

## 实现记录（2026-12-07）

- 新增 `core/practice/`：目录、可用性、记录解析、进度汇总及测试。
- `Practice.tsx` 拆成 `app/practice/` 的 `PracticePage`、`PracticeLayout`、
  `DictationRunner` 和 `RUNNERS` 注册表；听写行为不变，只多了练习名。
- `Attempt` 加 `kind`；旧 JSONL 行按听写读取，不重写文件；读取时跳过损坏行。
- 详情页在指南之后、句子列表之前展示练习列表与进度；无记录时显示
  「尚未练习」，读取失败不阻塞开始。
- 课程库标题改为「英语练习」，保存提示改为「再选择练习」。
- 断点续练：`PracticeRun` + 句子文本指纹 + 串行写入；详情页显示「继续」，
  完成写 `completedAt`，attempt 带 `runId`。
- 完成次数：`PracticeState.completed` 按练习类型计数，详情页显示「完成 N 次」；
  旧 run 文件迁移时已完成记 1 次。

## 风险与取舍

- **进度索引会漂移。** attempts 仍按句子下标统计，编辑课程后历史进度可能
  指到别的句子；续练 cursor 已用 `script` 指纹保护，不会续进不同文本。
  彻底解决需要稳定 sentence id。错题本已经改为「手动贴的快照」，不再依赖
  attempts 的下标，见 [wrong-answer-book.md](wrong-answer-book.md)。
- **进度口径。** 「已练」按有记录算；「看答案」不算完成，但仍是记录。展示时
  只取最近一次非揭示的正确率。
- **续练只到句子边界。** 半句输入和已提交结果不恢复；恢复后该句重新作答。
  这是刻意的：保存草稿的收益远小于状态复杂度。
- **cursor 依赖英文文本。** 编辑英文会让未完成 run 失效；只改翻译/时间戳
  仍可续。
- **多个练习诱使复制运行器。** 外框 + 纯评分函数约束重复；正文允许各自写。
- **详情页从单按钮变成列表**，必须保持主次层级和 44px 触控目标，避免所有行
  看起来权重相同。
- **记录增长。** 每句每次提交一行；目前量级很小，等做复习/统计时再加聚合。

## 参考

- [NN/g · 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)
- [NN/g · Button States: Communicate Interaction](https://www.nngroup.com/articles/button-states-communicate-interaction/)
- [GOV.UK Design System · Task list](https://design-system.service.gov.uk/components/task-list/)
- [Material Design 3 · Lists](https://m3.material.io/components/lists/guidelines)
- 既有记录：[lesson-detail.md](lesson-detail.md)、[library-course-table.md](library-course-table.md)
