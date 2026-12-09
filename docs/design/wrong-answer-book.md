# 错题本（wrong-answer book）

日期：2026-12-09
状态：**设计方案，尚未实现**。实现前先确认文末「待确认」。
范围：听写（以及以后的练习类型）产生的错句 → 汇总 → 复习 → 收口。

## 目标

1. **看得见**：学习者不用记得「哪节课的哪一句错了」，打开一个入口就能看到
   所有还没掌握的句子。
2. **练得准**：从错句直接重练那一句，而不是重跑整课；跨课也能连续复习。
3. **收得掉**：答对后从列表消失，看答案或不想再练的句子可以忽略；状态改变
   必须由真实练习记录驱动，不能靠手动勾选「我掌握了」。
4. **可扩展**：以后加跟读、中译英、拼写等练习时，错题本不改数据结构和页面
   骨架，只加一条「什么叫错」的规则。

## 非目标

- 不做题库、试卷、考试分数体系。
- 不做完整间隔重复调度（SRS）——先做「最近出错 + 未掌握」排序，SRS 留作第 5 阶段。
- 不改课程内容本身；错题本不复制、不改写句子和音频。

## 依据

- **检索练习比重复阅读有效**，所以复习必须让学习者重新产出答案，而不是只看
  答案。Roediger & Karpicke, _Test-enhanced learning_：
  [Psychological Science 2006](https://journals.sagepub.com/doi/10.1111/j.1467-9280.2006.01693.x)；
  Karpicke & Blunt, _Retrieval practice produces more learning than elaborative
  studying_：[Science 2011](https://www.science.org/doi/10.1126/science.1199327)。
- **错题复习是独立入口，不是课程内的附属列表**：Duolingo 把
  [_Mistakes_ 放在 Practice Hub](https://blog.duolingo.com/guide-to-duolingo-practice-hub/)，
  用户不需要先选课才能复习错题。
- **识别比回忆容易**：列表直接给英文/中文和课程名，不让用户回忆错在哪。
  [NN/g · Recognition and Recall](https://www.nngroup.com/articles/recognition-and-recall/)。
- **一行只承载一个动作，状态用文字**：沿用现有练习列表的选择。
  [Material 3 · Lists](https://m3.material.io/components/lists/guidelines)、
  [GOV.UK · Task list](https://design-system.service.gov.uk/components/task-list/)。
- 触控目标 ≥ 44px、焦点可见、状态不能只靠颜色：
  [WCAG 2.2](https://www.w3.org/TR/WCAG22/)。
- 代码事实：attempt 是**只追加**的记录，现有进度（已练句数、上次正确率）就是
  从它派生的（[practice-modes.md](practice-modes.md) §3）；错题本沿用同一思路。
- 已知风险：attempt 只用句子下标定位，编辑课程后历史下标会漂移
  （[practice-modes.md](practice-modes.md) §风险）。本文用文本指纹兜底，
  稳定 sentence id 留作后续迁移。

## 核心决策

| # | 决策 | 理由 |
| --- | --- | --- |
| 1 | 错题是**派生视图**，不是第二份记录 | 同一份 attempt 同时支撑进度和错题，不会出现两份数据不一致 |
| 2 | 新存储只放**用户显式动作**（忽略）和文本指纹 | 数据量最小；删掉文件也能从 attempt 重新长出列表 |
| 3 | 句子身份 = `(lessonId, index)` + 英文文本哈希 | 不迁移旧课程；编辑英文后旧错题自动失效，不会指到别的句子 |
| 4 | 复习产生**普通听写 attempt**，带 `origin: 'review'` 标记 | 正确率、已练句数、最近成绩复用同一套统计，不新增练习类型 |
| 5 | 「错 / 会」是**可替换纯函数** | 新练习类型只加一条规则，不改页面和存储 |
| 6 | 入口分两层：课程库 → 错题本（全局），课程详情 → 本课错题 | 复习时先看「今天练什么」；单课场景不用跳出去 |
| 7 | 存储按课拆文件，随课程删除 | 与现有 `practice/<lessonId>.*` 一致；同步冲突只影响一节课 |

## 数据模型

### 1. attempt 增加一个可选来源标记

```ts
// src/types.ts（现 AttemptBase 上追加）
export interface AttemptBase {
  kind: PracticeKind
  at: string
  index: number
  runId?: string
  /** review = 从错题本发起的复习；旧记录没有该字段，按 lesson 处理。 */
  origin?: 'lesson' | 'review'
}
```

- 复习**不新增** `PracticeKind`：它练的还是听写，评分和 diff 完全一样。
- `origin` 只用于以后做统计/调度；错题状态不依赖它。

### 2. 派生模型

```ts
// src/core/wrongbook/wrongbook.ts
export type WrongStatus = 'open' | 'ignored' | 'mastered'

export interface WrongItem {
  lessonId: string
  lessonTitle: string
  index: number
  /** 生成时的英文文本指纹；与当前课程不一致就不展示。 */
  textHash: string
  sentence: Sentence
  status: WrongStatus
  /** 出错次数（含 revealed）。 */
  wrongCount: number
  lastWrongAt: string
  /** 最近一次「真正作答」的正确率；只有 revealed 时为空。 */
  lastAccuracy?: number
  /** 历史最好成绩。 */
  bestAccuracy?: number
  /** 最近一次是「看过答案」而不是作答。 */
  lastWasRevealed: boolean
}
```

派生算法（纯函数，输入一节课的 attempts + 忽略标记）：

1. 只取 `index` 在课程句数范围内的 attempt；越界的按「课程被编辑过」丢弃。
2. 按 `(kind, index)` 分组，记录：最近一次 attempt、最近一次**非 revealed**
   attempt、最好正确率、错误次数。
3. **错误** = `revealed` 或 `accuracy < 1`（可被规则替换）。
4. **当前状态**：
   - `ignored`：忽略时间晚于最近一次出错时间；之后又答错会自动回到 `open`。
   - `open`：出过错，且最近一次非 revealed 作答不干净（或最近一次是看答案）。
   - `mastered`：出过错，但最近一次非 revealed 作答干净（≥ 掌握阈值）。
5. 英文文本哈希与当前句子不一致 → 不进入列表（旧记录保留，不删；课程改回
   原文时会重新出现）。

掌握阈值默认 `1.0`（听写按词比对，全对才是 1.0），常量放在规则里，以后可
按练习类型调整。

### 3. 忽略标记（唯一的持久化状态）

```ts
// EnglishLearning/practice/<lessonId>.review.json
export interface ReviewFile {
  version: 1
  /** key = String(sentenceIndex)；同一句只存最新一次动作。 */
  items: Record<string, { textHash: string; ignoredAt?: string }>
}
```

- 解析容错：坏行/坏字段直接丢弃，不阻塞课程详情和错题本。
- 写入时顺带清理「下标越界 / 文本哈希不一致 / 没有任何动作」的条目。
- 删除课程时一并删除该文件。
- 不存 `masteredAt`：掌握与否永远由 attempts 推导，避免两份状态打架。

## 页面与路由

### 全局错题本（新页面）

```
课程库  [新建课程] [错题本 · 7]
─────────────────────────────────────────────
错题本
7 句待复习 · 覆盖 3 课                    [开始复习（7 句）]
─────────────────────────────────────────────
The Quiet City · 第 4 句      上次 82% · 2 小时前
  The streets are still wet.          [重练] [忽略]
  街道还是湿的。
─────────────────────────────────────────────
...
─────────────────────────────────────────────
（空态）还没有错题。听写里答错的句子会自动出现在这里。
```

- 排序：`open` 在前，按最近出错时间倒序；同课连续排列，用课程名做小标签。
- 每行一个主操作「重练」，忽略是次级文字按钮；触控目标 44px。
- 「开始复习」按当前排队顺序逐句复习（第 4 阶段）。
- 忽略后可撤销（行内「已忽略 · 撤销」或页面底部「显示已忽略」开关）。
- 加载：读全部课程 + 每课 attempts 有一次汇总；显示「统计中…」，失败给
  非阻塞提示和重试，不影响课程库和练习。

### 课程详情（练习 tab）

- 有错题时，练习列表上方加一行：`错题复习 · 本课 3 句`，动作「复习」。
- 没有错题不占位置（不显示空行）；练习列表的既有层级不变。

### 复习会话（第 4 阶段）

- 复用听写卡片：重播、语速、输入、diff、正确率；进度显示 `第 3 / 7 句`。
- 答对后行内显示「已掌握」并把该句从队列移除；不自动跳到下一句（和现有
  听写一致，推进由用户点）。
- 记录 attempt：`kind: 'dictation'`, `origin: 'review'`, `index`,
  `accuracy`, `ops`，写到该句所属课程的 JSONL。
- 不使用 `PracticeRun`：错题队列每次都由「未掌握」重新推导，离开再进来不会
  丢进度，也不需要维护易漂移的 cursor。代价是复现「上次练到第几句」——决定
  接受，因为队列本身比位置更有意义。

## 文件与分层

```
src/core/wrongbook/rules.ts             什么叫错 / 什么叫会 / 排序权重
src/core/wrongbook/wrongbook.ts         派生列表、按课汇总、忽略标记合并
src/core/wrongbook/wrongbook.test.ts    纯逻辑测试
src/platform/store.ts                   loadReviewFile / saveReviewFile / deleteReviewFile
src/app/wrongbook/WrongBookPage.tsx     全局页（列表 + 空态 + 错误态）
src/app/wrongbook/WrongBookRow.tsx      单行（文字、状态、两个动作）
src/app/wrongbook/ReviewSession.tsx     复习会话（第 4 阶段，复用 DictationCard）
src/styles/wrongbook.css
```

命名注意：`src/app/review/` 已经是「保存前确认 / 校对」页面，错题本统一用
`wrongbook`，避免两个「review」混淆。

路由：

```ts
type Page =
  | ...
  | { name: 'wrongbook'; lessonId?: string }
```

全局入口不带 `lessonId`；课程详情入口带 `lessonId`，页面只显示该课。

## 可扩展性检查（以后加练习类型）

新增「中译英」时只需要：

1. 在 `rules.ts` 加一条 `PracticeRule`（哪些 attempt 算错、算干净）。
2. attempt 变体自带正确率或可映射成 0–1 分。
3. 错题本页面不改：行里的「上次成绩」按规则格式化。

不需要改：存储格式、路由、全局页骨架、删除课程逻辑、课程详情结构。

## 未采用方案

- **复制一份错题 JSONL**：两份数据会分叉，编辑课程后更难对齐；现有 attempt
  已经够用。
- **把错题塞进课程 JSON**：全局页要跨文件读写课程文件，风险高。
- **自动生成「错题课程」**：要复制音频/时间戳，课程库被派生数据污染。
- **只做每课错题**：复习时仍要逐课翻，违背「先看今天练什么」。
- **第一天就上 SRS**：排期算法需要稳定复习历史和稳定句子 id，先把派生列表
  和复习闭环跑通。
- **用 `kind: 'review'` 记录复习**：要在练习目录、进度、详情页都新增一种
  练习，收益只是多一个筛选维度；用 `origin` 更便宜。
- **手动勾选「已掌握」**：与「由真实作答驱动」冲突；真的不想练用「忽略」。

## 分阶段实现

1. **纯逻辑**：`rules.ts` + `wrongbook.ts` + 测试（不改 UI，不写文件）。
2. **存储**：`<lessonId>.review.json` 读写、解析容错、删课时清理。
3. **入口**：课程详情「本课错题」行；课程库顶栏「错题本 · N」+ 全局页。
4. **复习会话**：跨课队列 + 复用听写卡片 + `origin: 'review'` 记录。
5. **可选**：间隔复习（Leitner 盒）、稳定 sentence id、按错误类型筛选
   （漏词/多词/拼写）、按课程批量忽略。

## 迁移与风险

- **索引漂移**：文本哈希兜底；编辑英文后旧错题不出现，不会指到别的句子。
- **旧 attempt**：没有 `origin` 一律视为 `lesson`；没有 `runId` 不影响派生。
- **阈值争议**：`accuracy = 1.0` 才算掌握，少量标点/大小写差异在
  `core/diff.ts` 里已经归一化；如果仍太严，改规则常量即可。
- **数据量**：全局页要读所有课程和 attempts；当前量级很小，先直接读，出现
  卡顿后加内存缓存/按课增量。
- **多设备**：忽略标记按课文件、后写覆盖；错题列表由已同步的 attempts 派生，
  两台设备结论一致。
- **删除课程**：`deleteLesson` 增加 review 文件，避免孤儿数据。
- **空态/错误/加载/深色/窄屏/键盘**：第 3 阶段随页面一起补齐。
- **隐私**：不新增敏感数据；仍不写 vault 之外的密钥类内容。

## 待确认

1. 掌握阈值：1.0（全对）还是 ≥ 0.9（允许一个词）？
2. 「看过答案」的句子算不算错题？建议算，行里标注「看过答案」。
3. 复习答对的句子要不要计入课程「已练句数」？建议计入（它就是一次作答），
   但**不计**完成次数。
4. 全局入口放课程库顶栏，还是再加一个 Obsidian ribbon/命令？
5. 第 4 阶段先做单课复习，还是直接做跨课队列？

## 参考

- [Roediger & Karpicke 2006 · Test-enhanced learning](https://journals.sagepub.com/doi/10.1111/j.1467-9280.2006.01693.x)
- [Karpicke & Blunt 2011 · Retrieval practice](https://www.science.org/doi/10.1126/science.1199327)
- [Duolingo · Practice Hub（Mistakes）](https://blog.duolingo.com/guide-to-duolingo-practice-hub/)
- [NN/g · Recognition and Recall](https://www.nngroup.com/articles/recognition-and-recall/)
- [Material 3 · Lists](https://m3.material.io/components/lists/guidelines)
- [GOV.UK · Task list](https://design-system.service.gov.uk/components/task-list/)
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- 既有记录：[practice-modes.md](practice-modes.md)、[lesson-detail.md](lesson-detail.md)
