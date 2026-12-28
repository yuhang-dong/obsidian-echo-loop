# 预学、听力理解与文章讨论：三种模型辅助学习模式

日期：2026-12-28
状态：已实现
范围：课程「练习方式」新增 预学 / 听力理解 / 讨论；练习目录、注册表、提示词、
解析器、三种运行器、新样式、无进度会话的展示规则。
画板：`docs/mockup.fig` 的「7. 反馈修正与三种学习模式」页（03–05、06 决定/取舍）。
前置：[practice-modes.md](practice-modes.md)（课程的多练习模型）、[ask-ei.md](ask-ei.md)（小EI）。
后续变更：讨论模式的发送前 sidecar 检查与错误拦截见
[discuss-send-gate.md](discuss-send-gate.md)。

## 目标

1. 预学：在课文上点一个词查意思，或通过长按 / Shift 选一个连续词组查它在句子里的意思与用法。
2. 听力理解：模型把整课随机切成 2–6 个连续片段（只有一句的课为 1 段），覆盖全文；每段只播放音频、只答一道理解题。
3. 讨论：小EI 像微信 / WhatsApp 一样用英语发起并推动关于课文的对话；每条草稿在进入对话前由
   独立 sidecar 检查语法、用词和意思，有错时留在输入区给最小修改与错误列表，改到没有错误才发出；
   发出的回复旁保留对勾。
4. 三个模式都是模型辅助的一次性会话，不伪造句子级进度和续练点。

## 依据

| 决定 | 来源 | 用在哪 |
| --- | --- | --- |
| 长按进入选择状态、再点选更多项，是移动端的既有习惯 | [Apple · textSelection](https://developer.apple.com/documentation/swiftui/view/textselection(_:))、[Material Design 3 · Selection](https://m3.material.io/foundations/interaction/selection) | 预学的长按选词组；不打开系统菜单 |
| 内联文本目标不受 44px 最小命中区限制 | [WCAG 2.2 · 2.5.8 Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) | 词按 1.0em 正文排，不撑成 44px 按钮墙；至少提供 Shift + 点击 / Shift + Enter 的键盘路径 |
| 先教关键概念/词汇，再处理完整材料 | [Mayer & Fiorella · Pre-training principle](https://www.cambridge.org/core/books/abs/cambridge-handbook-of-multimedia-learning/principles-for-managing-essential-processing-in-multimedia-learning/A9E77D0172F905AC957689D1771E2888) | 预学；把生词和词组先查清 |
| 学习者自己控制节奏的分段比整段连续材料更容易消化 | [Mayer & Fiorella · Segmenting principle](https://www.cambridge.org/core/books/abs/cambridge-handbook-of-multimedia-learning/principles-for-managing-essential-processing-in-multimedia-learning/A9E77D0172F905AC957689D1771E2888)、[The testing effect in a social setting](https://psycnet.apa.org/record/2017-52846-001)（复习同时需要提取） | 听力理解由模型随机切段，每段之后必须作答 |
| 聊天界面需要明确的消息归属、输入状态和简短的往返 | [NN/g · The User Experience of Customer-Service Chat](https://www.nngroup.com/articles/chat-ux/) | 左右气泡、小EI 头像、等待圆点、一次性输入行 |
| 反馈放在发生处，避免把聊天变成考试 | [NN/g · Progressive Disclosure](https://www.nngroup.com/videos/progressive-disclosure/) | 只有答错才展开建议修改卡；无错时在用户气泡旁只给一个对勾 |

## 决定

### 1. 预学

- 把句子切成可点的 **word token + 分隔符**（`tokenizeSentence`）。英文缩写和连字符保留在
  一个 token 里，空格/标点不参与查询但决定词组拼接。
- **点词**立即调用模型，结合所在句返回 `term / pronunciation / partOfSpeech / meaning /
  usage / example / exampleZh`；`parsePrelearnLookup` 对坏 JSON 返回 `null`，界面就地保留
  重试按钮，不自动重试。
- **长按**（450ms）一个词进入词组选区，再点另一个词确定结尾，出现「查这个词组」和「取消」；
  Shift + 点击 / Shift + Enter 是键盘 / 辅助技术路径。选区只更新显示，不提前发起请求。
- 同一个 `(句子, 小写词)` 在本次访问内命中缓存，不重复扣费。选区、结果和缓存都在页面内存里，
  离开页面即消失。
- 该模式不需要整课音频，也不要求中文翻译；只要课程有句子即可。没有 API key 时先显示
  「预学需要模型释义」的设置卡。
- 模型提示词把所在句和选中的词一起送入，并明确：优先语境义、屈折形式指出原形、短语整体解释。

### 2. 听力理解

- 需求全文音频：课程无音频、时长为 0、或任意一句没有有效音频区间时，练习方式列表显示原因并禁用。
- 模型看到每个句子的下标与文本，被要求随机切成 `listeningTarget(n) = 2..6` 段（1 句课程为 1 段），
  覆盖全文、不重不漏，每段只给一道英文理解题（英文 prompt 与 3–4 个英文选项，正确下标、中文解析与一段中文大意）。
- `parseListeningPlan` 负责把模型真实会返回的坏切法修正：按 `from` 排序；重叠片段丢弃；
  中间空档由后一段向前补齐；第一节缺的开头归 0，最后一段补到最后一节；没有可用题目的片段丢弃；
  没有任何片段才报错。绝不编造题目。
- 界面每次只显示一段：音频按钮（可反复听、可暂停）+ 英文题干 + 英文选项；检查后才出现解析和
  「本段大意」。不显示原文，也不自动播放（避免未交互就出声）。题干和选项用英文，解析和大意
  仍用中文，听懂之后能直接核对。
- 段与段之间保留同一套选项与判分样式。最后一题后显示「整课听完了 / 答对 x / n」，
  手动「换一组切法（调用模型）」生成新 plan，「完成」返回课程。
- 切段按句子边界，不切进一个单词；播放使用该段首句的 `start` 到末句的 `end` 的真实音频范围。

### 3. 文章讨论

- 主对话请求用自由文本：系统提示把文章全文、对话规则和「一次只发 1–3 句、自然口语、不要纠错」
  发给模型；一次请求生成小EI 的下一条消息，第一条用隐藏种子 `请开始这场讨论。` 触发。
- 用户点击发送后，先只发 sidecar 检查；`verdict === 'ok'` 且草稿未变时，这条消息才进入
  对话并开始主对话请求；有错时停在输入区、主对话不调用。完整流程见
  [discuss-send-gate.md](discuss-send-gate.md)。
  主对话把历史（最多最近 16 条）和这条回复交给聊天模型，产出下一条小EI 消息；
  sidecar 把最近 6 条对话和草稿交给另一个系统提示，只返回
  `verdict / corrected / issues`，不写聊天内容。
- sidecar 的提示：口语允许宽松；`issues` 只留最必要 1–3 条；`corrected` 保留原意做最小修改；
  `type` 仅 `grammar / word / meaning / natural`。解析器把「声称 ok 但有 issue 或有修改」强制
  降为 `needs_work`；`ok` 时 `corrected` 必须等于原句且 issues 为空。
- 草稿的检查状态在输入框上方：检查中、有错误的建议修改卡、检查失败都停在草稿区，
  不进入已经发出的聊天；通过的回复进入对话后，在用户气泡旁显示绿色对勾（`aria-label`
  说明没有发现问题）。主对话失败显示底部错误条与「重试」，重试只补最后一条回复。
- 全程内存：会话不写 vault，离开页面即结束；与「小EI」工具定位一致。
- 输入框 Enter 发送、Shift+Enter 换行、IME 组字保护，上限 1000 字符；等待回复时禁用发送，
  但不锁输入框，用户可以先打下一句。

### 4. 进度与架构

- `PracticeKind` 增加 `prelearn | listen | discuss`；三者在 `PracticeDefinition` 上
  `tracksProgress: false`。`PracticeList` 不为它们显示覆盖度条、完成次数、续练点，
  `PracticeProgress` 逻辑与旧种类保持不变。
- 这三个模式不发生 `Attempt` / `PracticeRun` 写入，不改变旧练习记录；`parseRuns` 的类型保留所有种类，
  避免以后引入时成为未知 kind。
- 三者都要求 API key，但练习方式列表始终可见；进入后无 key 时显示设置卡而不是禁用整个模式。

## 状态与错误覆盖

- **预学**：文章可读 → 点词 loading → 就绪 / 失败 + 重试；词组选区有「已选」预览与取消；
  无 key 时设置卡；缓存命中直接展示。
- **听力理解**：加载骨架 → 失败 + 重试（不自动重试）；每段可播放 / 暂停 / 重听；
  检查前不能移动下一题；结束后有得分与换组；无完整音频时入口禁用并说明原因。
- **讨论**：小EI 开场加载 → 失败 + 重试；聊天中显示输入圆点；草稿检查中 / 有错停在输入区 /
  检查失败可重试；通过的回复带对勾进入对话；主对话失败底部错误条可重试；无 key 时设置卡。
- **共享**：空课程、无音频、坏模型 JSON、无 key、网络失败、窄屏与深色均沿用现有 token；
  没有新增 vault 文件或密钥保存路径。

## 文件与分层

```
src/core/practice/prelearn.ts        token 化、选区拼接、释义提示词与解析
src/core/practice/listening.ts       切段目标、提示词、覆盖全文的容错解析
src/core/practice/discussion.ts      聊天提示词、sidecar 提示词、回复解析
src/core/practice/catalog.ts         新增三种 kind、tracksProgress、可用性规则
src/app/practice/Prelearn*.tsx       预学文章、词按钮、选区、释义卡
src/app/practice/usePrelearnLookup.ts 单词级请求、缓存、重试
src/app/practice/Listening*.tsx      听力会话运行器、段落卡、选项、结束页
src/app/practice/useListeningSession.ts 计划生成、段索引、选择、判分、结束
src/app/practice/Discuss*.tsx        聊天运行器、气泡、发送前检查、输入
src/app/practice/useDiscussion.ts    对话 turns、主对话请求、错误重试
src/app/practice/useDiscussDraft.ts  草稿检查、编辑过期、通过后交给对话
src/app/practice/discussRequests.ts  主对话与 sidecar 的请求适配
src/app/practice/discussionTypes.ts  聊天气泡与检查状态的视图类型
src/app/practice/ChoiceOptions.tsx   错题与听力共用的选择控件
src/app/practice/PracticeSetupCard.tsx / PracticeErrorCard.tsx  共享状态卡
src/styles/prelearn.css              预学文章与选区
src/styles/prelearn-lookup.css       释义卡与加载/错误态
src/styles/session.css               模型会话的加载/错误/结果外壳
src/styles/listening.css             听力选项与结果
src/styles/discussion.css            聊天气泡与列表
src/styles/discussion-composer.css   输入区
src/styles/discussion-status.css     检查中/错误/重试状态
src/styles/discussion-review.css     sidecar 建议修改卡
```

## 未采用

- **系统原生文本选区 / 长按菜单**：Obsidian WebView 与 iOS 版本的文本菜单不一致，且会把“查词义”
  埋进「拷贝 / 查询」二级菜单；改为可控的 token 选区，并保留 Shift 键盘路径。
- **预学使用静态词典**：词义要依赖所在句，且短语需要整体解释；模型调用按需发生、按次计费。
- **听力切在任意毫秒**：句子边界能稳定映射到音频时间戳，避免切进单词或静音；随机的粒度是句子。
- **每段多题 / 听力填空**：本次先用每题一段、单选，保持音频—问题—解析的关系清楚；多题与产出型留待后续。
- **自动播放 / 自动重试**：自动播放会打扰，自动重试会产生重复付费请求。
- **把讨论保存成聊天记录**：和「小EI」一样定位为工具；vault 不增加对话文件。以后要历史时再设计同步格式。
- **流式聊天**：主对话一次返回一条短消息；没有流式也能用，先保证 sidecar 分离和错误恢复。
- **发送后再检查 / 带错误发送 / 检查通过后还必须再点一次**：本次的发送门在草稿阶段，
  有错不进入对话；无错则通过检查后直接发出。
- **把三种模式计入覆盖度**：它们没有逐句游标和可续练状态，显示假进度没有意义。

## 手动验证清单

- 预学：点词立刻显示 loading → 释义；点同一个词再次查不触发请求；长按一个词、点结尾词、按
  「查这个词组」能得到包含中间空格/标点的词组；取消后选区消失；Shift 点击也能进入词组。
- 预学失败：返回坏 JSON / 断网显示错误并可重试；无 API key 显示设置卡。
- 听力理解：模型 bad / 重叠 / 有缺口的切段被归一为覆盖全文且不重叠的段；每段音频能播放、
  暂停和重听；选项检查后才显示答案、解析和大意；结束后换一组会重新调模型。
- 听力无音频课程：练习方式列表显示「需要整课音频」并禁用按钮；有句子时间缺失时显示对应原因。
- 讨论：小EI 自动开场；发送有错的草稿→不进入聊天、出现发送前检查与建议修改；修改到无错
  后再发送→带对勾进入对话并收到下一句；发送正确草稿→检查通过后直接发出；检查失败可重试，
  主对话失败后底部可重试。
- 讨论第一轮和后续轮次的上下文顺序正确；输入框在等待回复时仍可输入但不可发送；
  Enter / Shift+Enter / 中文输入法组字都不误发。
- 三种模式在 390px 窄屏与深色模式下无横向溢出；返回按钮/焦点可见；聚焦到按钮、词、输入框符合键盘顺序。
