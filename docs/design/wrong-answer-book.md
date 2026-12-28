# 错题本：一块白板（wrongboard）

> 2026-12-14 起，白板新增「逐个学」和 `trained` 次数；2026-12-19 起又新增
> `mastered`、按次数排序和「测试」入口，「已掌握」不再等于删除。2026-12-28 起，
> 题卡答题前不显示答案，中译英一错一卡，解析也可加入白板；交互以
> [wrongbook-test-mastery.md](wrongbook-test-mastery.md)、
> [wrongbook-feedback-fixes.md](wrongbook-feedback-fixes.md) 与
> [wrongbook-learn.md](wrongbook-learn.md) 为准；下面保留的是初版白板的上下文。

日期：2026-12-09
状态：**第 1–2 阶段已实现（2026-12-09）**，LLM 出题还没做。本版取代 2026-12-09 的
「从 attempts 派生 + 自动收集」方案。
范围：任何练习模式里答错的**一句话**都可以贴到白板上；白板用来喂给 LLM 出题；
练会了就从板上擦掉。

## 一句话

> 错题本不是数据库，是一块白板：**你挑着贴上，练会了擦掉。**

## 目标

1. **有边界**：板上只有你主动贴上去的东西。几十张，一眼扫完，永远是「还没解决」的。
2. **一句话一个单元**：不论来自听写、中译英还是以后的模式，单元永远是「一句英文」。
3. **能直接喂 LLM**：一张卡的内容本身就是出题的原料，LLM 读得懂就够了，不需要
   程序先把它解析成字段。
4. **擦得掉**：掌握与否由你判断，点一下就从板上消失。

## 非目标（本版明确不做）

- 不做自动收集、不做正确率阈值判定、不做 SRS 排期。
- 不做错题统计、复习次数、掌握度分数。
- 不在课程详情里放「本课错题」——白板只有一个，入口只有一个。
- 不记录「这句来自哪节课第几句」：贴上来的是句子本身。

## 与上一版的关键差异

| 维度 | 2026-12-09 派生视图 | 本版白板 |
| --- | --- | --- |
| 收集 | 所有 `accuracy < 1` 的句子自动出现 | 只有你贴上去的才在板上 |
| 数据 | 视图，从 attempts 实时派生 | 一段独立存在的内容 |
| 掌握 | `accuracy ≥ 1` 自动判定 | 你点「已掌握」 |
| 位置 | 每课一个 `review.json` + 课程内入口 | 一个文件，一个入口 |
| 复习 | 重放听写卡片 | LLM 按题目模式出题 |

改掉的原因：自动收集会让错题本变成「第二份练习记录」，数量上去了，价值下来了。
真正有信号的是你当时心里那句「这句我老是错」——人工挑一次成本最低；机器去猜最贵。

## 数据格式：`{ id, content }`

一个 JSON 文件，数组里每项只有两个字段：

```json
[
  {
    "id": "k3f9a2",
    "content": "**听写**\n\nThe streets are still wet.\n我写：the street are still wet.\n\n漏 `streets`，多 `street`。"
  },
  {
    "id": "m8b1c4",
    "content": "**中译英**\n\n讲座取消了。\n\nThe lecture was cancelled.\n我写：The lecture is cancelled.\n\n时态：说好的是过去发生的事。"
  }
]
```

- 程序只碰 `id`：做列表 key、定位删除。**不解析 `content` 里的任何字段。**
- `content` 是自由文本（约定写 markdown）：插件按模板写一段、LLM 自己写一段、你手写
  一段都行。要加音标、近义词、出题建议，直接写进 content，代码不动。
- 没有 `mode / answer / input / ops / version` 这些字段。**这就是全部的 schema。**

为什么这么切：

- **信封用 JSON**：和插件里其他数据一致，读写不用自己发明格式；数组天生有序，
  增删就是一行。删除按 `id`，永远不会误伤另一张卡。
- **内容用自由文本**：卡片以后多半由 LLM 写进来，结构一定会变；只在正文上自由，
  格式就不会逼着迁移旧数据。
- **渲染免费**：content 里的 markdown 用现成的 `react-markdown` + `remark-gfm`
  （`AiMarkdown` 已经在用），粗体、引用、代码、列表都能用。

`id` 的规矩：

- 写入方给：插件生成 6 位随机串（`k3f9a2`）；LLM 写卡时也给一个短串，别重复就行。
- 读取时遇到**缺 id / id 重复**：内存里补一个，下次写入时就地修好，内容一个字不丢。
- 顺序 = 数组顺序，新卡放最前，所以默认最近贴的在前。

## 存储

- **一个文件**：`EnglishLearning/wrongbook.json`。100 张卡约 20–30 KB。
  一张卡一个文件会让目录里多出几百个小文件，同步也变成几百个条目，不值当。
- 写入 = 读一次、改数组、整体写回；不重排、不重写别的卡的内容、不补格式。
- 读取失败（JSON 坏了，或根本不是卡片数组）不当空板：不写、不显示空态，提示「白板文件读不出来，
  暂时不能记录」，免得把坏文件覆盖成空文件。
- 单项坏了（不是对象、content 不是字符串）逐项丢弃，不阻塞整块白板。
- 不做迁移：白板是新数据，旧 attempts 不进板；白板也不写 attempts。

## 交互

### 入口：全局

课程库顶栏 `[错题本 · 7]` 进白板；白板页里「贴一张」写一张卡。就这两处。

- 课程库顶栏按钮是次级样式（`新建课程` 仍是主按钮），计数为 0 时不显示数字。
- 空板时顶栏不出现「贴一张」，空态里给一个主按钮，两条路不重复。
- **中译英练习已经接上**：批改结果块底部一行「加入错题本」，只在该句 `needs_work`
  时出现；听写的「一键贴」还留到下一轮（它要先定位置）。
- 写入失败不打断操作，提示后可以再点；不丢输入框里的内容。
- 同一句重复贴：内容一样的卡只留一张，新的盖住旧的并挪到最前，不叠两张。

中译英写进来的卡是这段 markdown（`src/core/wrongbook/cardText.ts`），
人看得懂、模型也直接能读：

```
**中译英**

他每天走路上学，所以鞋子总是脏的。

我写：He walk to school every day, so his shoes are always dirty.
参考：He walks to school, so his shoes are always dirty.
最小修改：He walks to school every day, so his shoes are always dirty.

问题：
- 语法：「He walk」第三人称单数 → He walks
- 意思：「so …」中文说的是原因，这里写成了并列 → That's why …

主谓一致有问题；……
```

「最小修改」和输入一样时不写；「问题」为空时不写这一节。

### 看：一块白板

```
英语练习                          [错题本 · 7] [新建课程]
──────────────────────────────────────────────────────
错题本                                         [出题（7 张）]
──────────────────────────────────────────────────────
听写
The streets are still wet.
我写：the street are still wet.
漏 streets，多 street
[已掌握]
──────────────────────────────────────────────────────
中译英
讲座取消了。
The lecture was cancelled.
我写：The lecture is cancelled.
[已掌握]
──────────────────────────────────────────────────────
（空态）白板是空的。
```

- 一列平铺，卡片之间只用分隔线：白板要平，不要一层层容器和阴影。
- 卡片正文按 markdown 渲染，和 AI 回答用同一套样式规则（`el-ai__text--md` 抽成
  通用组件）。
- 每张卡只有一个可点区域：「已掌握」。卡片本身不可点（本版没有跳转目标）。
- 「已掌握」= 按 id 从数组移除；页面底部出现 5 秒撤销条「已掌握 1 张 · 撤销」，
  撤销就把这张卡原样插回原位置。
- 触控目标 44×44，焦点可见；状态用文字，不靠颜色。
- 从来没贴过和删到空用同一句空态文案；文件很小，不需要加载转圈。

### 出题：LLM 拿卡片出题（第 3 阶段）

- 输入：板上最近的卡（一次最多 10 张），给 `id + content` 原样——不解析、不重排，
  模型自己看得懂「听写/中译英」和「我写错了什么」。
- 输出：JSON 题目数组；题型由我们之后定义的「题目模式」决定，先做**填空**和
  **选择**。每题带 `cardId` 回指卡片，对不上就丢。
- 判分在本地做（比对答案文本），不让模型判自己的题；生成失败只提示，不自动重试，
  避免重复付费（沿用现有 `parseJson` + 一次一调的约定）。
- 答对后卡片上出现「已掌握」提示，**仍然由你点**才擦掉。答对一次不等于真的会了
  （可能蒙对，或题出简单了）；这一下确认成本极低，却能让白板保持可信。

## 依据

| 规则 | 来源 | 用在哪 |
| --- | --- | --- |
| 检索练习优于重读 | [Roediger & Karpicke 2006](https://journals.sagepub.com/doi/10.1111/j.1467-9280.2006.01693.x) | 复习是「出题让你产出答案」，不是「再看一遍」 |
| 识别比回忆省力 | [NN/g · Recognition and Recall](https://www.nngroup.com/articles/recognition-and-recall/) | 卡片直接给原句、翻译、我写的，不让你回忆错在哪 |
| 用户控制与撤销 | [NN/g · 10 Usability Heuristics #3](https://www.nngroup.com/articles/ten-usability-heuristics/) | 「已掌握」立即删除 + 5 秒撤销 |
| 触控目标与焦点 | [WCAG 2.2 · 2.5.5 / 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) | 44px 目标（AA 只要求 24px，本仓库统一取 44）、焦点可见 |

## 文件与分层

```
src/core/wrongbook/cards.ts        {id, content} 的解析 / 规范化 / 追加 / 移除 / 去重
src/core/wrongbook/cards.test.ts   13 条纯逻辑测试
src/app/wrongbook/WrongBoard.tsx   白板页：列表 / 空态 / 撤销条
src/app/wrongbook/WrongCardRow.tsx 单张卡（正文 = 一段 markdown）
src/app/wrongbook/CardComposer.tsx 「贴一张」的输入框
src/app/wrongbook/useWrongCards.ts 读文件 + 三个动作（add / master / restore）
src/app/Markdown.tsx               通用 markdown 渲染（从 AiMarkdown 抽出）
src/platform/wrongbook.ts          读写 `EnglishLearning/wrongbook.json`
src/platform/store.ts              两个薄方法转发给上面
src/styles/wrongboard.css          平铺列表、撤销条、输入框
src/styles/markdown.css            原 ai-markdown.css，从 `.el-ai__text--md` 改成 `.el-md`
```

路由：`{ name: 'wrongbook' }`，一个页面，不带 `lessonId`。命名统一用 `wrongboard`
（`src/app/review/` 已经占用了 review 这个词）。

## 分阶段实现

1. ✅ **能看**：纯函数 + 读写文件 + 白板页 + 已掌握/撤销。
2. ✅ **能贴（手动）**：课程库入口 + 页面里「贴一张」。
3. **能贴（练习里）**：中译英 ✅（批改结果底部「加入错题本」）；听写答错时一键贴，
   入口位置待定。
4. **能练**：LLM 出题（填空、选择）+ 答题 + 已掌握；喂几张、先做哪种题型都往后放。
5. **能扩展**：中译英等新模式接入，只要它能在答错时写出一段 content。

## 风险与取舍

- **可能一张都不贴**：手动的代价是板上可能永远是空的。缓解：贴的入口要足够顺；
  如果上线一周还是 0 张，说明这功能没价值，直接删掉，不要改成自动收集。
- **可能空着擦**：板子会变成假的「我全会了」。缓解：撤销条 + 以后可以看「本周贴 N
  张、擦 M 张」；不加拦截，拦截会把工具变成老师。
- **手改 JSON 容易改坏**（漏引号、换行没转义）：读取失败就停止写入并提示，绝不覆盖；
  真要手改，让 LLM 改比手打安全。
- **content 没有结构**：将来想做「按模式筛选」「统计漏词」这类功能，得重新解析文本
  或者给卡片补字段。接受——现在还没有人需要它们。
- **单文件多设备**：两台设备同时贴，后写的会盖掉先写的。练习基本是单设备行为，
  接受；要合并就得引入墓碑或按卡拆文件，那更复杂。
- **出题质量**：LLM 可能出重复题、太简单的题。缓解：只喂最近的 10 张，答对不自动擦。

## 未采用方案

- **严格字段 schema**（`mode / answer / input / ops`）：卡片以后多半由 LLM 写，
  结构一定会变，每变一次就要迁移旧数据；而程序其实只需要 `id` 和一段文本。
- **纯 markdown 单文件 + 标记行**：删除要按字节切、手改后定位就对不上；JSON 信封
  加 id 更稳。
- **一张卡一个文件**：几百个小文件，目录噪音和同步条目都不值当。
- **存 lessonId / 第几句 / 时间**：卡片要能独立存在，溯源只会带来「课程改了怎么办」
  这类没人会用的分支。
- **把错题写进 attempts / 从 attempts 派生**：两套数据要互相对齐，编辑课程后还得
  处理下标漂移。
- **「已掌握」需要先答对一次**：多一道门，收益是防止空着擦，代价是很多「我已经会了」
  的句子擦不掉。
- **忽略 / 归档 状态**：状态一多就要有筛选器、标签和空态分支；先只有「在板上」和
  「不在板上」。
- **卡片跳回原句重练**：需要给练习加 `startAt` 参数和新路由分支，等于第二套复习入口。
- **每课一个错题入口**：违背「一个白板」的初衷，复习前还得先选课。

## 实现记录（2026-12-09）

- **入口**：课程库顶栏一个按钮进白板；白板页「贴一张」手写。练习里的一键贴没做。
- **已掌握**：随时可点，不要求先答对；删掉后 5 秒内可以撤销，撤销插回原位置。
- **去重**：正文相同就是同一张卡，新贴的盖住旧的挪到最前。
- **坏文件**：读不出来时整块白板只显示一条提示，并且**拒绝写入**，不覆盖。
- **共享渲染**：AI 回答的 markdown 规则从 `.el-ai__text--md` 抽成 `.el-md`，
  白板卡片复用同一套排版，没有第二份 markdown CSS。
- **测试**：`cards.test.ts` 13 条（解析容错、补 id、去重、撤销不重复）。
- 预览：`playground/index.html` 加了白板与空态两块，`npm run preview -- --only wrong-answer`。

### 后续补记：中译英写入白板（2026-12-09）

- 卡片正文由 `core/wrongbook/cardText.ts` 生成：中文、我写的、参考、最小修改、问题列表、
  总评；没有的段落直接不写。
- 写入走同一条 `updateWrongCards`：正文相同就去重，文件读不出来就拒绝写入并提示。
- 只有 `needs_work` 的句子给这个按钮；已加入后按钮变成「已加入错题本」，重新检查一次
  会重置状态（那是一次新的错误记录）。

## 下一步

1. 练习页里答错时的记录入口（位置单独定）。
2. LLM 出题：喂几张、先填空还是先选择，等真正做的时候再定。

## 参考

- [Roediger & Karpicke 2006 · Test-enhanced learning](https://journals.sagepub.com/doi/10.1111/j.1467-9280.2006.01693.x)
- [NN/g · Recognition and Recall](https://www.nngroup.com/articles/recognition-and-recall/)
- [NN/g · 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)
- [WCAG 2.2 · Understanding SC 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- 既有记录：[practice-modes.md](practice-modes.md)、[dictation-session.md](dictation-session.md)
