# 错题反馈修正：先答题再给答案、一错一卡、原位改错、解析入库

日期：2026-12-28
状态：已实现
范围：错题题卡、中译英加入错题本、改错题输入、题后解析保存、出题提示词。
画板：`docs/mockup.fig` 的「7. 反馈修正与三种学习模式」页（00 标题 → 06 决定/取舍）。
前置：[wrongbook-test-mastery.md](wrongbook-test-mastery.md)（测试模式与诊断出题）。

## 目标

1. 题卡在答题前不显示考点、参考答案，也不提供能看到答案的「原错题」入口。
2. 一句中译英里有多个错误点时，每个错误点单独成为一张错题卡，而不是把整句所有问题塞进一张。
3. 改错题把原句预填进编辑框，学习者直接改，不再整句重新输入。
4. 训练题答完后的「解析」可以单独加入错题本，成为之后还能练的卡片。

## 依据

| 决定 | 来源 | 用在哪 |
| --- | --- | --- |
| 未作答前只呈现题目，答案放到检查之后 | [NN/g · Progressive Disclosure](https://www.nngroup.com/videos/progressive-disclosure/) | 题卡不再一开始渲染考点、参考、原错题 |
| 先自己产出再核对，比直接看答案更能留下记忆 | [Roediger & Karpicke 2006 · Test-enhanced learning](https://pubmed.ncbi.nlm.nih.gov/16507066/) | 保留「先写/选，再检查」的节奏；答案只在检查后出现 |
| 一张卡只教一个点，复杂材料分段处理 | [Mayer & Fiorella · Segmenting and pre-training principles](https://www.cambridge.org/core/books/abs/cambridge-handbook-of-multimedia-learning/principles-for-managing-essential-processing-in-multimedia-learning/A9E77D0172F905AC957689D1771E2888)、[Vanier College · Flash Cards](https://vaniercollege.libguides.com/studying-takingexams/flashcards) | 中译英一错一卡；每张卡只保留一个「这一处」 |
| 在已有内容上修改，而不是从零回忆 | [NN/g · 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)（识别而非回忆 / 错误预防） | 改错题预填原句，直接编辑 |
| 解析本身是可再次复习的知识点 | [Roediger & Karpicke 2006](https://pubmed.ncbi.nlm.nih.gov/16507066/) | 反馈里的解析可加入错题本 |

## 决定

1. **先答题，再揭示。** `focus`、参考答案、`WrongCardContext` 都只在 `checked` 之后渲染；
   出题提示词同时要求 `prompt` / `stem` 不直接写出考点表达（`translate` 的 `mustUse` 是
   题目要求，保留在指令里）。答完后的反馈展示「考点」，原错题仍可展开。
   学习模式的「先看原题」步骤保持不变：那是练习前的复习，不是题卡。
2. **一个 issue 一张卡。** 中译英的 `issues` 每个产生一张卡，标题标明「语法 / 意思」，
   共同的中文、我写、参考、最小修改保留作上下文，但「这一处」列表只有当前这个 issue；
   没有 issue 时仍回落成一张带 summary 的卡。一次点击通过 `addCards` 在一个
   `updateWrongCards` 写入批次里加入全部卡片，第一张放在最上面。相同正文仍按原规则去重、
   保留 `trained` 并重置 `mastered`。卡片数量不限，模型给出的多错点不会被合并。
3. **改错题原位编辑。** `correct` 类型的初始输入等于题干（错句），界面不重复渲染题干，
   输入框标签改为「在原句上改」。判分仍用归一化后的可接受答案；不改就检查会判错。
4. **解析可以再入库。** 反馈底部在 `question.explanation` 非空时提供「把解析加入错题本」；
   卡片包含题目、答案、考点和解析，写入走与其它错题卡相同的 `wrongCards.add` 统一入口。
   加入成功后按钮变成状态文字，避免重复写入；失败沿用卡片底部的写回错误。其它题型同样
   适用，不要求答错才显示。解析为空时不显示按钮。
5. **不自动保存。** 解析加入错题本是显式动作，和「小EI 知识点建议」一样由人确认。

## 数据与接口

- `WrongCard` 的磁盘格式不变：`{ id, content, trained, mastered }`；新增卡片仍由
  `newCardId` 生成唯一 id。
- `cardText.ts` 对外导出 `translateCardTexts(input): string[]`；纯函数，无 IO。
- `cards.ts` 新增 `addCards(cards, entries)`；顺序为输入顺序在最上面。
- `grading.ts` 新增 `initialAnswer(question)`，只有 `correct` 返回题干，其余返回空字符串。
- `explanationCard.ts` 的 `explanationCardText(question)` 生成稳定的解析卡正文；解析为空
  返回空字符串。
- 旧卡、旧测试模式和「逐个学」流程不受影响；测试仍可用原错题卡内容出题。

## 状态与边界

- **题卡**：未检查时只有题目与输入；检查后显示结果、考点和原错题入口；有解析时出现
  「把解析加入错题本」。
- **加载 / 错误态**：出题中不显示原错题和考点；生成失败不自动重试，不增加训练次数。
- **中译英加入错题本**：一句多个 issue 会一次加多张；白板不可读时整次写入失败并保留
  错误提示，不产生半批卡片。
- **改错题**：原句始终在可编辑框中；不修改直接检查会按本地判分判错并显示参考答案。
- **窄屏 / 深色**：只新增文本按钮与反馈内动作，触控目标 44px；输入框与反馈沿用既有样式。

## 未采用

- **只在界面隐藏 `focus`、仍允许展开原错题**：原错题正文通常含参考答案，入口本身就在泄漏答案。
- **为了不泄漏答案而改出题模型不生成参考答案**：检查后仍需要答案与解析，且测试模式只给题卡不给原卡。
- **把多错点卡片做成一个分组组件**：白板的数据模型就是扁平卡片，分组会引入新数据结构与迁移。
- **改错题用逐词 chip 或富文本编辑器**：当前可直接在预填原句上编辑，交互更少，也更容易在手机上输入。
- **自动把解析保存成错题卡**：会制造大量重复卡片，也会打断答题节奏。

## 手动验证清单

- 开始测试/逐个学出题后，确认题面没有「考点」、没有参考/答案、不能展开原错题；检查后才出现。
- 用一条含两个错误的翻译检查，点一次「加入错题本」，白板出现两张卡，各自只有一条 issue，第一张在最上面。
- 改错题：输入框预填错句；只改错处后检查为正确；不改直接检查为错误；下一题输入换成新错句。
- 从任一批次检查后的解析点「把解析加入错题本」，白板新增一张含题目/答案/考点/解析的卡；重复点不会重复加。
- 白板文件不可读时加入解析失败，显示统一写回错误，卡片状态不变。
- 深入深色、390px 窄屏，确认反馈与动作不横向溢出。
