# 知识点进错题本（knowledge card）

日期：2026-12-12（2026-12-20 补记：生词/短语也可出卡；一次回答可出多张）
状态：已实现（2026-12-12）：`suggest_knowledge_card` + 回答下方建议卡 + 点击写入错题本。
范围：小EI 回答里的「建议卡」：把一条值得复习的知识点——可迁移的规则，或用户问到的生词/短语——压成卡片，学习者点「加入错题本」才写入。
画板：`docs/mockup.fig` 的「4. 知识点入错题本」页（00 标题 → 01 流程 → 02 建议卡 →
03 已加入 → 04 错题本 → 05 手机 → 06 状态 → 07 取舍）。按 AGENTS §1.1 独立成页。

## 一句话

> 小EI 回答里冒出一点以后还用得上的东西（规则，或你问到的生词/短语）时，把它压成一张带例句和出处的卡；
> **点「加入错题本」才写进文件**，不点就什么都不发生。

## 目标

1. **从「解释一次」到「留下来复习」**：不要求学习者自己总结，AI 把规则压成可复习的最小单位。
2. **AI 只提议，写入由人决定**：写 vault 是不可逆副作用，卡片先摊开将写入的正文。
3. **所见即所存**：卡片的标题、规则、例句、出处，就是写入错题本的正文；没有第二份格式。
4. **不新增存储类型**：仍是 `{ id, content }` 的 markdown 卡，错题本不解析、不做迁移。
5. **不打断对话**：卡片在回答下方，加入后就地变成「已加入」，不开弹窗、不跳页。

## 非目标

- 不做知识点复习计划、间隔重复、测验。
- 不做错题本的分类、筛选、搜索（v1 里知识点和错题混排，用标签区分）。
- 不做同义去重：卡片是 markdown，不解析（完全相同的正文仍会前置）。
- 不做一键批量加入：一次回答可以有多张建议卡，但每张卡各自点「加入错题本」；不做「全选 / 全部加入」。
- 不改反馈区的「加入错题本」：那个按钮写的是这道题，这里的卡片写的是规则。

## 依据

| 规则 | 来源 | 用在哪 |
| --- | --- | --- |
| 让用户知道系统能做什么、做了什么 | [Microsoft HAX · G1](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/) | 卡片把将写入的正文摊开，不是「我帮你加了一条」 |
| 支持高效忽略 | [Microsoft HAX · G8](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/) | 不加入就是不点，不设第二个「不用了」 |
| 说清系统为什么这么做 | [Microsoft HAX · G11](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/) | 出处精确到课程与句号；没有引用就不写出处 |
| 控制与自动化要平衡，允许退出 | [Google PAIR · Feedback + Control](https://pair.withgoogle.com/chapter/feedback-controls/) | 建议可采纳、可忽略；写入要一次明确点击 |
| 次要信息不抢主内容 | [NN/g · Visual hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/) | 卡片是回答的附件，只有一个主按钮 |
| 触控目标 ≥ 44×44、焦点可见 | [WCAG 2.2 · 2.5.8](https://www.w3.org/TR/WCAG22/) | 加入按钮、移除、关闭 |

## 流程

```
提问 ──▶ 小EI 流式回答
              │
              ├─ 回答里出现值得复习的规则或生词/短语
              │     └─ 调 suggest_knowledge_card（同一轮，不额外调用）
              │           └─ 回答下方出现建议卡
              │                 ├─[加入错题本]──▶ 写 wrongbook.json ──▶ 卡片变「已加入」
              │                 └─ 不点 ──▶ 不写文件；卡片留在对话里
              └─ 没有值得记的点 ──▶ 不出卡，也不提示「这次没有建议」
```

## 工具契约

工具名 `suggest_knowledge_card`，由模型在回答中主动调用；**只返回「已展示」，不写文件**。

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| `title` | string | 2–40 字 | 知识点名称，一个短语，不是句子 |
| `rule` | string | 4–160 字 | 一句话：什么时候用、为什么 |
| `example` | string | 3–160 字 | 一个短英文例句，可取自本句 |
| `contrast` | string? | ≤160 字 | 可选的易错对比（错误 → 正确） |

```ts
// platform/ai/tools.ts（示意）
suggest_knowledge_card: tool({
  description: '当回答里有可迁移的规则或用户问到的生词/短语时，提议加入错题本；只提议，不写入。',
  inputSchema: z.object({
    title: z.string().min(2).max(40),
    rule: z.string().min(4).max(160),
    example: z.string().min(3).max(160),
    contrast: z.string().max(160).optional(),
  }),
  execute: async (): Promise<{ shown: boolean }> => ({ shown: true }),
})
```

agent 只走一步（`stopWhen: stepCountIs(1)`）：工具结果不回灌模型，不会因为出卡再发一次
模型请求，所以提示词要求「先回答完，最后再调用」。提示词里另加三条（`ASK_SYSTEM_PROMPT`）：

1. **只在有值得复习的点时调用**：可迁移的规则，或用户正在问的生词/短语/表达；不是每个回答都调用，没有就不调用，不硬凑。特别不要因为“只是问一个词”就不调用。
2. **一个点一张卡，可以出多张**：回答里有几条值得复习的点就调用几次；不要把两个点塞进一张。
3. **不重复、不宣告**：正文里不要再复述卡片内容，也不要写「已加入错题本」——
   卡片会显示在回答下面，加不加入由学习者决定。

工具结果只回 `{ shown: true }`；模型据此收尾，不自动继续生成「已帮你加好」。

## 卡片正文（写入文件的内容）

由客户端用 `knowledgeCardText(point, source)` 生成，模型只提供前四个字段：

```markdown
**知识点 · 一般现在时：第三人称单数加 -s**

主语是 he / she / it 或单数名词时，一般现在时的动词加 -s。

- 例：The city wakes slowly.
- 易错：× The city wake slowly.

> 出自《The Quiet City》第 1 句
```

- `source` 由页面从当前检查的上下文补：`出自《{lessonTitle}》第 {sentenceIndex + 1} 句`；
  没有引用（普通问答）就整行省略，不写「出自本句」。
- 标题里的换行折成空格；各字段 trim 并按上限截断。卡片仍是纯 markdown，
  错题本只渲染、不解析。
- 完全相同的正文复用 `addCard` 的既有行为：前置而不是重复。

## 写入

沿用反馈区「加入错题本」的路径：

```ts
store.updateWrongCards((cards) =>
  addCard(cards, newCardId(new Set(cards.map((card) => card.id))), knowledgeCardText(point, source)),
)
```

- 失败：卡片内一行 `没有写进错题本，再试一次。`，按钮留在原处；不自动重试。
- 读不出文件：沿用错题本现有错误文案（`白板文件读不出来…`）。
- 不做撤销：错题本已有删除与 5 秒撤销；面板里再加一个撤销是重复控制（AGENTS §1.2）。

## 界面

**位置**：助手消息内部，正文之后；卡片宽度跟随消息列（380px 面板里约 348px）。

```
知识点                                  ← 10px，Muted，字距 0.08em
一般现在时：第三人称单数加 -s            ← 13.5px Bold
主语是 he / she / it 或单数名词时…       ← 12.5px，行高 160%
例：The city wakes slowly. / …          ← 12px，Muted
出自《The Quiet City》第 1 句            ← 10.5px，Muted
[加入错题本]                             ← 主按钮，36px 高 / 44px 命中区
```

- 卡片：`Page` 底、`Line` 1px 描边、圆角 12、内边距 14；不加底色、不加阴影，不引入新颜色。
- 加入后：按钮行换成 `已加入错题本`（11.5px，Muted），卡片正文保留，作为记录。
- 失败：按钮下方一行 `没有写进错题本，再试一次。`，红色只用于这一行错误。
- 无引用：没有「出自…」这一行，卡片高度自然少 18px。
- 空态/加载/禁用：卡片不单独做这些状态——它跟着回答流出现；写入中用 `aria-busy`，
  按钮置灰，避免双击写两次。
- 无障碍：卡片 `role="group" aria-label="知识点建议"`；按钮是原生 `button`；
  「已加入」与错误用 `aria-live="polite"`；焦点不被抢走。
- 深色：全部走 Obsidian 变量；卡片与面板同色，只靠 `Line` 分层（画板 06 的深色是一次性示意）。
- 画板 02 的 1–5 在面板右侧留白，用 1px 引线指向对应元素：它们是标注，不参与卡片布局，
  也不改变文字宽度（AGENTS §1.3）。

## 分支

| 情况 | 行为 |
| --- | --- |
| 没有 key | 没有回答，也就没有卡片；缺 key 提示沿用面板现有状态 |
| 普通问答（无引用） | 仍可出卡，只是不写「出自…」 |
| 模型没有调用工具 | 回答里没有卡片，不补占位，不提示「这次没有建议」 |
| 一次回答调用多次 | 每张都显示（不静默丢内容）；每张卡各自加入 |
| 同一张卡加过 | 点「加入」后卡片显示已加入；正文完全相同会在白板里前置 |
| 写入失败 | 卡片内错误 + 按钮可重试 |
| 换句 / 离开练习 | 引用、对话、建议卡一起清空（与「3. 反馈追问」同一条规则） |
| 关闭面板再打开 | 同一会话里卡片与已加入状态仍在；不落盘 |

## 文案

| 位置 | 文案 |
| --- | --- |
| 卡片标签 | `知识点` |
| 主按钮 | `加入错题本` |
| 写入中 | 按钮 `正在加入…`（禁用） |
| 已加入 | `已加入错题本` |
| 写入失败 | `没有写进错题本，再试一次。` |
| 出处 | `出自《The Quiet City》第 1 句` |
| 例句 | `例：The city wakes slowly.` |
| 易错（可选） | `易错：× The city wake slowly.` |

产品界面不写「AI 只会建议，不会自动加入」这类说明：卡片本身就是预览，按钮就是确认，
结构已经说清楚（AGENTS §1.2）。

## 代码布局（实现时）

```
src/core/wrongbook/knowledgeCard.ts        KnowledgePoint / KnowledgeSource + knowledgeCardText()
src/core/wrongbook/knowledgeCard.test.ts
src/platform/ai/tools.ts                   tool() 包装 + 工具描述
src/platform/ai/prompt.ts                  提示词里的调用规则（可以多次、每点一张、不重复）
src/platform/ai/ask.ts                     ToolLoopAgent({ tools, stopWhen: stepCountIs(1) })
src/app/ai/AiKnowledgeCard.tsx             卡片：闲置 / 加入中 / 已加入 / 失败
src/app/ai/AiMessage.tsx                   按 part 渲染 text 与工具卡
src/app/ai/AiPanel.tsx                     接 context + onAddKnowledgeCard
src/app/ai/AiHost.tsx                      转发写入回调
src/app/App.tsx                            wrongCards.add()：唯一的写入路径
src/styles/ai-card.css                     卡片样式（BEM，.el-ai__card）
docs/mockup.fig                            「4. 知识点入错题本」
```

实现与画板的差异（都很小）：

- 卡片圆角用 `--el-radius`（10px），不新造 12px 的 token；主按钮沿用 `.el-btn--primary`，
  `min-height: 44px` 满足触控目标。
- 卡片顶部与回答之间 10px；出错时错误行在按钮下方；加入后按钮换成可聚焦的
  `已加入错题本` 状态行，不再保留一个按不动的按钮。
- 出处在该卡片第一次出现时冻结：之后移除引用不会改已有卡片的出处；新卡片按当前上下文
  决定有没有出处。
- 画板 04 把「知识点」画成小标签；实际写入的是 `**知识点 · 标题**` 一行，错题本按
  markdown 渲染。面板里的卡片是 React 组件，可以把标签和标题分开排；两处信息相同，
  排版不同。

- 卡片正文在 `core/` 生成，纯函数、可测；组件不拼 markdown 字符串。
- 写入在 `App` 注入，`AiHost`/`AiPanel` 不 import `store`，沿用组件不碰平台能力的约束。
- 工具只依赖 `ai` 与 `zod`（已有依赖），不新增包。

## 补记：生词也可以出卡，一次回答可以出多张（2026-12-20）

原提示词和工具描述只写了「可迁移到别处用的规则（语法、搭配、用法）」，模型因此认为
用户单独问一个不认识的词时不需要调用 `suggest_knowledge_card`。现在两处都明确包含：

- 用户正在问的生词、短语、固定表达，以及词义、词性、用法、易混词；
- 提醒「不要因为只是问一个词就不调用」；
- 一次回答里有多个值得复习的点时，多次调用工具、每点一张卡；界面按 tool call 逐张渲染，
  `AiMessage` 本来就支持多张，不需要新存储或新组件。

卡片格式与存储不变，生词卡只是内容不同：

```markdown
**知识点 · abandon：放弃**

动词，表示“放弃、抛弃”，常用 abandon doing sth。

- 例：They abandoned the plan.
- 易错：abandon 后接 doing，不接 to do。
```

没有新增字段、没有迁移；写入仍由学习者点「加入错题本」触发。词汇同样需要主动回忆，
所以适合走同一条「提议 → 用户确认 → 进错题本 → 之后由测试检验」的路径。

## 已知限制（v1）

- 同义不同措辞的卡片会并存；不做标题指纹或语义去重。
- 只在卡片出现的那条消息里显示；切走句子就随对话一起清空，不落盘。
- 普通问答的卡片没有来源，之后在错题本里只知道「是小EI 加的」，不知道出自哪句。
- 模型仍可能建议一个太浅的点；学习者点不点就是过滤器，v1 不评质量。
- 加入后不能从面板跳到错题本查看；需要自己打开错题本页。
- 出处按卡片出现时的上下文冻结；若先移除引用再问，新的建议卡不会再带出处。

## 风险与取舍

- **每轮都出卡会把面板变成推荐流**：提示词限制「只在有值得复习的点时、每点一张，可以多张」；
  没有「以后不再建议」的开关（不做设置项）。
- **建议与回答重复**：卡片要求压缩成标题 + 一句话 + 例句，回答本身不再复述。
- **写入是副作用**：确认只在卡片内发生一次；不加第二层弹窗，避免「确认疲劳」。
- **错题本混杂**：知识点和错题同列，用 `知识点` 标签区分；筛选留给后续版本。
- **模型编造出处**：来源字段不交给模型，由持有上下文的面板补。
- **误点**：加入后正文保留、错题本可删；不做面板内撤销，避免与错题本已有的撤销重复。

## 与既有决定的关系

- **复用「3. 反馈追问」的对话与引用**：建议卡出现在同一条对话里；换句清空沿用同一条规则。
- **不改错题本存储**：`wrongbook.json` 仍是 `{ id, content }[]`，`content` 仍是 markdown。
- **不改 `ask-ei.md` 的面板 chrome**：不加头像、不加提示条；卡片是消息内容的一部分。
- **不改反馈区的「加入错题本」**：两个入口写的东西不同，一个是这道题，一个是这条规则。

## 参考

- [Microsoft HAX · Guidelines for Human-AI Interaction](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/)
- [Google PAIR · Feedback + Control](https://pair.withgoogle.com/chapter/feedback-controls/)
- [NN/g · Visual hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/)
- [WCAG 2.2 · 2.5.8 Target Size](https://www.w3.org/TR/WCAG22/)
- 本仓库：[ask-more.md](ask-more.md)、[ask-ei.md](ask-ei.md)
