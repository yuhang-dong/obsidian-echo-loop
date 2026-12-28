# 中译英（translate practice）

日期：2026-12-09
状态：已实现（2026-12-09）。
范围：课程详情 → 练习方式 → 中译英：给中文，写英文，由模型批改语法与漏译。
参考实现：一个自用的回译工具（`retell` 页 + 它的 `lib/retell.ts`）——流程相同，
但那边是自己贴原文、现场生成中文；我们课程里已经有中文，所以省掉那一步。

## 目标

1. **产出，而不是再读一遍**：看到中文，自己写出英文，等价于检索练习。
2. **不逼一种写法**：一句话可以有多种正确译法，判分只看语法和意思，不逐字比对。
3. **反馈能直接改**：指出是哪一段、错在哪、怎么改；给「最小修改后」而不是换一篇范文。
4. **和听写共用一套壳**：同样的课程详情入口、恢复、完成次数、动作行。

## 非目标

- 不给分数、不做「通过率」排行榜；`verdict` 只有 pass / needs_work 两档。
- 不评文风、不评「地道不地道」——那会变成范文比较。
- 不批量出题、不做翻译练习的历史回放。
- 不在练习里重新翻译句子（没有中文的句子直接不参与，见「可用性」）。

## 依据

| 规则 | 来源 | 用在哪 |
| --- | --- | --- |
| 检索练习优于重复阅读 | [Roediger & Karpicke 2006](https://journals.sagepub.com/doi/10.1111/j.1467-9280.2006.01693.x) | 先写、后看反馈，而不是先看答案 |
| 帮用户识别、诊断、恢复 | [NN/g · 10 Usability Heuristics #9](https://www.nngroup.com/articles/ten-usability-heuristics/) | 反馈指出原句的哪一段、问题是什么、怎么改 |
| 错误信息要具体、可操作、不评价人 | [GOV.UK · Error message](https://design-system.service.gov.uk/components/error-message/) | 不写「翻译不准确」，写「`He walk` 第三人称单数 → `He walks`」 |
| 触控与焦点 | [WCAG 2.2 · 2.5.5 / 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) | 44px 动作行、焦点可见、状态不只靠颜色 |

## 与听写的差别

| 维度 | 听写 | 中译英 |
| --- | --- | --- |
| 提示 | 音频（没有音频时给中文） | 中文 |
| 答案 | 唯一英文原句 | 没有唯一答案 |
| 判分 | 本地词级 diff → `accuracy` | 模型：语法 + 意思是否完整 → `verdict` |
| 反馈 | 差异 + 正确率 | 问题列表 + 最小修改 + 一种参考写法 |
| 一次提交 | 很便宜，可以反复检查 | 一次模型调用，按次付费 |
| 记录 | `DictationAttempt` | `TranslateAttempt` |

## 判分规则

模型只被要求做两件事，走 JSON 模式，一次调用：

- **语法**：时态、主谓一致、冠词、单复数、介词、搭配、拼写、语序。
- **意思**：中文里的信息点有没有漏译、错译、含糊。

返回形状（`src/core/practice/translate.ts`）：

```json
{
  "verdict": "pass 或 needs_work",
  "summary": "一句话总评",
  "issues": [{ "type": "grammar 或 meaning", "quote": "学生原句里的片段", "problem": "问题", "fix": "怎么改" }],
  "corrected": "最小修改后的句子"
}
```

三条硬规则在代码里强制，不靠提示词自觉：

1. **`verdict` 不能盖住问题**：`issues` 非空时一律读成 `needs_work`；模型说 pass 也不算。
2. **`needs_work` 但什么都没说** = 没有结果，提示重试，**不写记录**（不产生假错题）。
3. **`corrected` 是学生句子上的最小修改**，不整句换成参考写法；和输入相同就不展示。

参考答案（课程里的英文原句）在批改后一起给出，标注「参考写法」，明确它不是标准答案。

## 数据

- 错题本：点「加入错题本」才写 `EnglishLearning/wrongbook.json`，不是自动的；卡片正文
  由 `core/wrongbook/cardText.ts` 生成：每个 `issue` 一张卡（没有 issue 时一张总卡），
  一次写回全部；正文重复则合并。2026-12-28 的错误点拆卡细节见
  [wrongbook-feedback-fixes.md](wrongbook-feedback-fixes.md)。
- 记录：`practice/<lessonId>.jsonl` 一行一次检查，`kind: 'translate'`，存
  `input / verdict / issues / corrected? / summary?`。只追加，不改写。
- 断点：`practice/<lessonId>.runs.json` 的 `runs.translate`，和听写各自一个 cursor；
  完成次数记在 `completed.translate`。到达这门课最后一个「有中文的句子」即算一次。
- 进度：`summarizePractice(kind, attempts, indices)` 按**这门练习自己的句子列表**统计，
  所以「已练 3/10」里的 10 是有中文的句子数，不是课程句数。
- 详情页状态：听写显示上次正确率，中译英显示「上次通过 / 上次需修改」。

## 可用性

中译英需要 `sentence.zh`。有的课程（音频 + 文稿对齐）可能个别句子没翻译，所以：

- 至少有一句有中文 → 可用。
- 一句中文都没有 → 该行禁用，写「课程还没有中文翻译」。
- 有中文的句子参与练习，没中文的**直接跳过**，不提示、不占进度分母。

代价：跳过的句子不会告诉用户「这里还有一句没练」；换来的是一句没翻译不至于把整门
练习挡掉。要彻底消掉这个差别，得在编辑课程时保证每句都有翻译，那是另一件事。

## 界面

```
第 3 句 / 12 句                                 已检查 2 次
[========------------------]
他每天走路上学，所以鞋子总是脏的。          ← 中文提示，唯一题面
用英文写出来
[ He walk to school every day, … ]          ← 只写，不给答案
⌘/Ctrl + Enter 检查。写法和参考不一样没关系。
┌ 还需要改一改 · 第 2 次检查 · 改过了，再检查一次
│ 主谓一致有问题；……
│ [语法] "He walk" 第三人称单数 → He walks
│ [意思] "so …" 因果写成了并列 → That's why …
│ 最小修改后  He walks to school every day, …
│ 参考写法    He walks to school, …
└
[上一句]                          [重新检查] [下一句]
```

- 卡片骨架、进度条、动作行、手机上的贴底行为全部复用听写（`el-sentence-card`），
  只有反馈块是新样式（`el-translate`）。
- 反馈不是分数：`pass` 写「意思完整，没有语法硬伤」，`needs_work` 写「还需要改一改」，
  颜色只是辅助。
- 改过输入后反馈还在，但注明「改过了，再检查一次」，不会假装是最新的。
- 检查中按钮变「批改中…」并禁用；失败只显示一行可操作的错误，不自动重试（一次一付费）。
- 没有 API key 时提示「中译英要模型批改」并给「去设置」，检查按钮禁用。
- `needs_work` 的结果底部有「加入错题本」：中文、我写的、参考写法、最小修改作为共同
  上下文，每个 issue 单独成一张卡放进白板（见 [wrong-answer-book.md](wrong-answer-book.md)）。
  加入后按钮显示「已加入错题本」或「已加入 N 张错题卡」，重新检查会重置；
  写入失败只提示，不影响继续练习。
- ⌘/Ctrl + Enter 检查；Enter 仍是换行（这里写的是句子，不是单号）。

## 文件与分层

```
src/core/practice/translate.ts       提示词、反馈解析（纯函数，可测）
src/core/practice/translate.test.ts
src/core/practice/attempts.ts        translate 行的读取与校验
src/core/practice/progress.ts        按 indices 统计 + verdict
src/core/practice/catalog.ts         第二个练习定义 + indices()
src/app/practice/TranslateRunner.tsx 卡片状态、检查、续练
src/app/practice/TranslateCard.tsx   题面 + 作答 + 动作行
src/app/practice/TranslateResult.tsx 反馈块
src/app/practice/translateState.ts   草稿与「改过了」判定
src/app/practice/useTranslateCheck.ts 一次模型调用（不自动重试）
src/styles/translate.css
```

## 风险与取舍

- **判分不稳定**：同一个答案两次可能拿到不同反馈。缓解：只做两档判定、把「哪一段、
  怎么改」写进 issue；不给分数，所以波动不影响其他统计。
- **模型可能太宽松**（把错的说成 pass）或太苛刻（把另一种正确写法算错）。提示词两边
  都压：既要求指出具体问题，又要求句式不同不算错；真出错时用户可以再检查一次。
- **一次调用一次钱**：没有缓存、没有自动重试；同样的答案重复检查会重复付费。
- **没有中文的句子**：直接跳过，见「可用性」。
- **子集带来的分母**：编辑课程后若某些句子失去翻译，历史进度可能分母变小；统计只
  计当前覆盖到的句子，不补历史。

## 参考

- [Roediger & Karpicke 2006 · Test-enhanced learning](https://journals.sagepub.com/doi/10.1111/j.1467-9280.2006.01693.x)
- [NN/g · 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)
- [GOV.UK · Error message](https://design-system.service.gov.uk/components/error-message/)
- [WCAG 2.2 · Understanding SC 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- [practice-modes.md](practice-modes.md)、[dictation-session.md](dictation-session.md)
