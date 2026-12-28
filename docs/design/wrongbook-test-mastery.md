# 错题测试与诊断出题：按次数排队、测全对才问掌握

日期：2026-12-19
状态：已实现
范围：错题本白板排序与入口、测试模式、已掌握归档、AI 出题提示词与题型、本地判分。
画板：`docs/mockup.fig` 的「6. 错题测试与诊断出题」页（00 标题 → 04 决定/取舍）。
前置：[wrongbook-learn.md](wrongbook-learn.md)（逐个学、每批 3 题、听力播放修复）。
后续变更：题卡答题前不显示考点 / 原错题、一错一卡、改错原位编辑、解析可加入错题本，
见 [wrongbook-feedback-fixes.md](wrongbook-feedback-fixes.md)。

## 目标

1. 每次打开「逐个学」都从训练次数最少的卡开始；白板默认列表同样按次数从少到多。
   练完一张后它的次数 +1，下一次自然会轮到更生的卡，不会永远从第一张重来。
2. 新增「测试」：从训练次数最多的卡开始，每张跳过看原题、直接出题；整批全对后
   才询问是否把这张卡标记为「已掌握」。
3. 已掌握的卡离开学习队列和主白板，进入底部折叠的「已掌握」区；可以「移回」，
   「移出」仍保留 5 秒撤销。
4. AI 出题先诊断卡里最小、最具体的错误片段（例如 `about these aspects` → `for that`），
   再围绕这个考点出题；每道题带考点，整批至少 2 种题型、至少 1 道让学习者自己写出考点的
   产出型题。
5. 题型从 2 种选择题扩展到 6 种；选择/填空/改错/听写本地判分，中译英提交后交给
   模型批改（必须用到题目的考点表达）。

## 依据

| 决定 | 来源 | 用在哪 |
| --- | --- | --- |
| 已掌握归档默认收起，主白板只放还要练的 | [NN/g · Progressive Disclosure](https://www.nngroup.com/videos/progressive-disclosure/) | 底部 `<details>` 默认折叠；展开后才显示「移回 / 移出」 |
| 粗指针下目标至少 44px | [WCAG 2.2 · 2.5.8 Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)、[Technique C42](https://www.w3.org/WAI/WCAG22/techniques/css/C42.html) | 折叠标题、移回/移出、文本输入与按钮沿用 `@media (pointer: coarse)` 44px 规则 |
| 检索测试比重复阅读更能留住记忆 | [Roediger & Karpicke 2006 · Test-enhanced learning](https://pubmed.ncbi.nlm.nih.gov/16507066/) | 「测试」模式让用户主动产出答案；全对后才提议掌握 |
| 自己生成的答案记得更牢 | [Slamecka & Graf 1978 · The generation effect](https://psycnet.apa.org/doiLanding?doi=10.1037%2F0278-7393.4.6.592) | 新增 fill / translate / correct / dictation 等产出型题，而不是复述原句的选择题 |
| 用户控制、由人确认、可撤销 | [NN/g · 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) | 全对只问不自动标记；已掌握可移回；移出 5 秒撤销 |

## 决定

1. **排序按 `trained` 升序，稳定排序。** 白板里的在学列表和「逐个学」队列都用这个顺序；
   相同次数保持存储顺序（新贴的在前）。「测试」用降序。会话开始时拍下队列快照，
   中途标记已掌握不会让下一张从脚下换位。
2. **测试是独立入口，不重复学习步骤。** 白板顶栏同时有「逐个学 →」和「测试」；
   测试直接从次数最多的卡出题，不先展示原错题；题卡答题前不显示考点，检查后才允许展开原错题。
   测试不增加 `trained`；它只负责筛选出可以提议掌握的卡。
3. **只有整批全对才询问掌握，且必须用户确认。** 答错时只给「再测一次（换一批新题）」和
   「下一张 →」，不出现掌握入口；全对时显示「要把这张卡标记为已掌握吗？」以及
   「标记为已掌握 / 再测一次 / 先不标记，下一张」。点确认才写 `mastered: true`。
4. **已掌握不是删除。** 卡片仍在 `wrongbook.json`，只是不再进入在学列表、逐个学和测试队列；
   课程库的错题数也只算未掌握的卡。底部「已掌握」区默认折叠，每张可「移回」重新进入队列，
   也可「移出」删除（5 秒撤销）。课程库计数不含已掌握。
5. **两个动作分开命名。** 原来学习页的「已掌握 · 训练 +1」实际只加次数，容易和真正的掌握
   混淆；现在叫「训练 +1 · 下一张」，只有测试流程里的「标记为已掌握」才改变归档状态。
6. **先诊断，再出题。** 模型 JSON 先返回 `analysis: { focus, note }`：`focus` 是用学习者
   最终应写出的英文短语表示的考点（如 `for that`），`note` 是一句中文解释。每道题也有
   `focus`。界面在题卡检查后显示「考点」，批次结束显示「诊断」。
7. **题型覆盖与迁移。** 六种 `kind`：`choice`、`listening`、`fill`、`translate`、`correct`、
   `dictation`。每批恰好 3 题，至少 2 种题型、至少 1 道产出型；题目换新语境，不再把原句
   换个题型抄一遍。`translate` 带 `mustUse`（必须用到的考点表达）、`reference` 与可接受的
   完整答案；`fill` 给挖空句和可接受填法；`correct` 给错句并把原句预填进编辑框；`dictation` 用
   Kokoro 朗读整句。
8. **本地能判的本地判，中译英交给模型。** 选择题按选项下标；`fill / correct / dictation`
   与模型给出的可接受答案做归一化比较（忽略大小写、标点、撇号与多余空格）。`translate`
   点击检查后发一次批改请求：把中文、参考写法、其他可接受写法、`mustUse` 和学生答案一起
   交给模型，模型按“语法 + 意思 + 是否用对必须用到的表达”给出 `pass / needs_work`、
   `summary`、`issues` 和 `corrected`；只要有一条 issue 就不是 pass。批改中锁定输入与
   选项，失败就地显示原因，学习者可以原样再点一次检查（不自动重试）。解析器对坏题逐题
   丢弃，整批无可用题才报错并可手动重试。
9. **无 API key 时不发请求。** 学习页沿用原来的开始前提示；测试模式在出题前显示
   「先连接一个模型」，避免必然失败的一次调用。
10. **状态和错误就地显示。** 生成中 / 失败 / 写回失败 / 空板 / 最后一张 / 无 key 都有
    对应文案；不自动重试模型，退出不计数。

## 现在有什么题型

改之前只有两种，都是单选：

| kind | 形式 | 判分 |
| --- | --- | --- |
| `choice` | 中文指令 + 可选英文题干 + 3–4 个选项 | 选下标 |
| `listening` | Kokoro 朗读一句英文 + 3–4 个选项 | 选下标 |

这次新增四种：

| kind | 形式 | 判分 |
| --- | --- | --- |
| `fill` | 挖空英文句，填缺失词/短语 | 与可接受填法归一化比较 |
| `translate` | 中文题干，写完整英文；带 `mustUse` 与参考句 | 模型批改语法、意思与 `mustUse`，返回 pass / needs_work |
| `correct` | 给含同类错误的英文句，预填后原位修改 | 与可接受整句归一化比较 |
| `dictation` | 听整句并写出整句 | 与可接受整句归一化比较 |

后续可以考虑（本次不做）：连词成句/排序、句型转换、词形变换、判断/多选、听力填空、
口语跟读（复用 ASR 评分），以及带额外约束的翻译（正式/口语、同义替换）。这些都需要新的
交互控件或新的判分路径，先让这 6 种稳定跑起来。

## 数据

`EnglishLearning/wrongbook.json` 每张卡新增第四个字段 `mastered`：

```json
{ "id": "k3f9a2", "content": "**中译英**…", "trained": 2, "mastered": false }
```

- 旧文件缺少 `mastered` 时按 `false` 读；只有显式 `true` 才归档，坏值不改变卡片。
- 同内容重新贴入时保留 `trained`，但把 `mastered` 重置为 `false`：错误又出现了，卡片回到
  在学队列。
- 排序与队列在内存里计算，不重写数组顺序；`trained` 仍由「训练 +1」每次 +1。
- 看板、逐个学、测试、课程库计数都使用同一组纯函数：`activeCards`、`sortByTrained`、
  `sessionQueue`。

## 状态

- **白板**：标题显示在学数量（没有在学时若已有掌握卡显示「错题都掌握了」）；有在学卡时
  出现「逐个学 →」和「测试」；底部「已掌握」折叠区。
- **逐个学**：按次数升序逐张；先看原题再出题；批次结束显示「训练 +1 · 下一张」。
- **测试**：按次数降序逐张；直接出题；全对后询问掌握；答错只可再测或下一张；完成态回白板。
- **题卡**：检查前只有题面和输入，检查后显示考点和反馈；改错题预填原句；文本题用 textarea，支持 ⌘/Ctrl + Enter 检查；
  听力与听写复用本机 Kokoro 播放器。中译英检查时按钮显示「批改中…」并锁定输入与选项，
  批改后显示模型总评、问题列表、最小修改和参考答案；失败时保留输入，原处提示并可再检查。
- **错误与空态**：无 key、模型失败、只读/坏白板文件、空板、最后一张都有对应画面。

## 文件与分层

```
src/core/wrongbook/cards.ts            mastered、sortByTrained、activeCards、sessionQueue
src/core/wrongbook/questionTypes.ts    六种题型、analysis、batch 类型
src/core/wrongbook/questionPrompt.ts   诊断优先的出题提示词与 token 上限
src/core/wrongbook/questionParse.ts    单题解析与容错
src/core/wrongbook/questions.ts        整批解析、analysis 合并、3 题上限
src/core/wrongbook/grading.ts          归一化与本地判分（translate 除外）、参考答案
src/core/wrongbook/translateGrade.ts   中译英模型批改提示词与 pass 判定
src/app/wrongbook/WrongBoard.tsx       排序、测试入口、掌握区、撤销
src/app/wrongbook/WrongMasteredSection.tsx  底部折叠的已掌握区
src/app/wrongbook/WrongCardRow.tsx     在学/已掌握两种行操作
src/app/wrongbook/WrongLearnPage.tsx   学习/测试队列快照与外壳
src/app/wrongbook/WrongTrainingView.tsx 两种模式的出题状态与写回
src/app/wrongbook/WrongQuestionCard.tsx 六种题型的题卡与输入/判分状态
src/app/wrongbook/WrongQuestionFeedback.tsx 判分后的答案、模型反馈与解析
src/app/wrongbook/WrongQuestionInput.tsx 文本题输入
src/app/wrongbook/WrongBatchEnd.tsx    学习批次结束
src/app/wrongbook/WrongTestEnd.tsx     测试批次结束与掌握询问
src/app/wrongbook/WrongAnalysisNote.tsx 诊断展示
src/app/wrongbook/useWrongTraining.ts  输入状态、本地判分、批次状态
src/app/wrongbook/useWrongTranslateGrader.ts 中译英模型批改请求
src/app/wrongbook/trainingTypes.ts     训练会话状态与公开接口类型
src/app/wrongbook/useWrongCards.ts     setMastered 写回
src/styles/wrongboard.css              白板与已掌握区
src/styles/wronglearn-*.css            题卡、输入、诊断与测试操作
```

## 未采用

- **自动按全对标记掌握**：答对一次不等于真的会了；全对只提议，用户确认才归档。
- **掌握后删除卡片**：会丢掉回看和移回的可能；归档比删除更适合复习工具。
- **测试也增加训练次数**：测试是筛查，不是学习；否则「按次数排序」会被测试本身搅乱。
- **把已掌握做成分页/筛选器**：当前卡片量很小，一个默认折叠的区块足够；等卡多到需要搜索
  再做。
- **所有文本题都调模型判分**：fill / correct / dictation 有明确的可接受答案，本地归一化
  比较足够快且不产生费用；只有 `translate` 需要判断语法、意思和必用表达，按题发一次批改请求。
- **每张卡固定一套题**：批次不持久化，重测/再出都换一批新题，避免背答案。

## 手动验证清单

- 电脑：白板有 0 / 1 / 4 次三张卡 → 列表顺序 0/1/4；「逐个学」从 0 次开始；练完一张后
  次数 +1，回白板顺序更新；「测试」从 4 次开始。
- 测试：全对 → 出现「标记为已掌握」询问；答错 → 没有掌握入口；标记后卡移入底部「已掌握」，
  不再出现在逐个学/测试/课程库计数；「移回」后回到在学列表；移出可 5 秒撤销。
- 出题：用用户给的 `about these aspects` → `for that` 卡，检查 analysis 的 focus/note 与
  题目里出现 `for that`，且批次至少 2 种题型、至少 1 道产出型。
- 判分：六种题型各答对、答错一次；填空/改错/听写的大小写/标点/空格差异算对；
  `translate` 交模型批改：用到 `for that` 且语法、意思正确算 pass，缺 `for that` 算
  needs_work；批改中锁定输入与选项，批改失败可原样重试；空答案不能检查；检查后不能改答案。
- 错误路径：无 key、模型返回坏 JSON、模型失败、白板文件不可读、中途退出不计数。
- 窄屏（390px）与浅/深色：题卡、选项、输入、已掌握折叠区都不横向溢出；焦点可见。
- iOS/iPadOS 真机：听力/听写播放、文本输入和键盘弹起仍可操作。
