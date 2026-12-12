# 反馈追问（ask more）

日期：2026-12-10
状态：已实现（2026-12-11）：中译英反馈 → 小EI 追问。界面在 `docs/mockup.fig` 的
「3. 反馈追问」页（00–07），按 AGENTS §1.1「一个需求一页」独立于主流程。
范围：中译英反馈块里的「追问」：把这一条反馈带进小EI，继续问；打开不调用模型，
问一句一次调用，关掉即清空。

## 一句话

> 看不懂、想多问一句的时候，不用把反馈复述一遍：**点「追问」，这条反馈跟着你进小EI。**

## 目标

1. **不打断练习**：追问是旁路，不是新的一步。练习停在原处，关掉就回来。
2. **不用复述**：中文题面、我的答案、问题列表、最小修改、参考写法，一次带过去；
   用户只需要问「为什么」。
3. **不改判、不续费**：追问只解释，不重新批改，也不会因为打开面板就花掉一次调用。
4. **说清楚在问什么**：面板顶部一条引用，副标题标着这是第几次检查。
5. **复用而不是新建**：还是小EI，同一个入口、同一套键盘与滚动、同一套样式。

## 非目标

- 不做第二个聊天产品：不保存历史、不做会话列表、不做分享。
- 不让追问改答案：不自动重写用户句子，不把回答写回练习记录。
- 不做追问推荐/评分（「这个回答有用吗」），也不做追问次数统计。
- v1 只接中译英反馈；听写反馈、错题本卡片后续复用同一个组件。

## 依据

| 规则 | 来源 | 用在哪 |
| --- | --- | --- |
| 支持高效触发：AI 服务要能随时被叫出来 | [Microsoft HAX · G7](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/) | 入口就在反馈底部，不藏进菜单 |
| 说清系统为什么这么做 | [Microsoft HAX · G11](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/) | 上下文条带原句与问题，回答有据可查 |
| 次要信息不抢主内容 | [NN/g · Visual hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/) | 引用压成一行，回答是面板的主角 |
| 用户自己决定要不要看解释 | [Duolingo · Explain My Answer](https://blog.duolingo.com/explain-my-answer-now-free/) | 点开不自动发问，用户选了才调用 |
| 非模态浮层 / 手机上底部 sheet | [Apple HIG · Popovers](https://developer.apple.com/design/human-interface-guidelines/popovers)、[M3 · Bottom sheets](https://m3.material.io/components/bottom-sheets/overview) | 复用 `ask-ei.md` 的面板，不新做一层 |
| 触控目标 ≥ 44×44、焦点可见、Esc 关闭 | [WCAG 2.2 · 2.5.8](https://www.w3.org/TR/WCAG22/) | 追问入口、关闭按钮按 36–44 做 |

## 流程

```
看到反馈 ──[追问]──▶ 面板带上下文打开 ──▶ 选建议 / 打字 ──▶ 流式回答 ──▶ 继续问 ──▶ 关掉
                        0 次调用              1 问 1 次调用             焦点回「追问」
```

1. **入口**：反馈底部操作行，`加入错题本` 在左，`✦ 追问` 在右。次级样式：描边、
   12.5px 字，不和「重新检查」抢主操作；命中区 44px。
2. **打开**：复用现有 380px 小EI 面板（桌面浮层、手机底部 sheet），在练习页贴右上，
   避开底部「重新检查 / 下一句」。
   只挂一条**本次检查的引用**（一行灰字 + 竖线），不预置问法。打开本身不调用模型。
3. **提问**：直接打字 → 一次模型调用，流式回答，可中断。
4. **继续**：同一面板里多轮；每轮都带同一条快照，所以「它/这句/刚才那个」都有指代。
5. **关闭**：Esc / ✕，焦点回到刚才那个「追问」按钮；练习、作答、反馈原样都在。

### 分支

| 情况 | 行为 |
| --- | --- |
| 没有 key | 「追问」照常可点；面板显示缺 key 与「去设置」，设置完回来还是这条上下文 |
| 调用失败 | 面板内一行可操作错误 + 重试；和检查一样**不自动重试**，不重复扣费 |
| 用户重新检查了 | 旧回答仍标「第 1 次检查」；顶部提示「你重新检查过」+「用最新反馈」一键换快照 |
| 用户换了一句 | 引用与对话一起清空；新句子从空对话开始，旧回答不会挂在另一句上 |
| 面板已经开着 | 再点「追问」只换上下文 / 聚焦输入框，不叠第二个面板 |
| 窄屏 | < 600dp 变底部 sheet；追问按钮留在操作行，不被 sheet 盖住 |

## 上下文：一次检查，一份快照

追问只带这一条，不读页面、不带其它课程内容：

```jsonc
{
  "lessonId": "the-quiet-city",
  "lessonTitle": "The Quiet City",
  "sentenceIndex": 0,          // 第 1 句
  "zh": "城市慢慢醒来。",
  "reference": "The city wakes slowly.",
  "attempt": {
    "input": "The city wake slowly",
    "verdict": "needs_work",
    "summary": "动词要用第三人称单数……",
    "issues": [{ "type": "grammar", "quote": "wake", "problem": "缺少第三人称单数", "fix": "wakes" }],
    "corrected": "The city wakes slowly.",
    "checkedAt": "2026-12-10T11:20:00.000Z",
    "checkNo": 2               // 第 2 次检查
  }
}
```

三条硬规则（提示词 + 代码各守一条）：

1. **只解释，不重判**：系统提示明确「不要重新批改、不要给分数、不要改用户的答案」；
   追问没有调用批改器的工具。
2. **快照不漂移**：面板里的引用与用户刚看到的那次 `TranslateAttempt` 一字不差；
   重新检查后要用户点「用最新反馈」才更新。
3. **引用只占一行**：不做卡片、不做底色、不做推荐问法。引用是锚点，问题由用户自己组织。

## 与既有决定的关系

- **改一条旧决定**：`ask-ei.md` 写的是「不给模型页面上下文」，提示词里让小EI 请用户
  贴句子。追问是**用户主动带上的单条反馈**，不是持续读页面——仍然没有读页面的能力，
  只是把这一次检查作为系统上下文传进去。`ASK_SYSTEM_PROMPT` 那句「你看不到……」保留，
  在带上下文时追加一段「这次你可以看到一条检查」。
- **不落盘**：沿用「对话只在内存里」。追问的快照来自 `practice/<lessonId>.jsonl` 里已经
  存在的 attempt，不需要新的存储。
- **一次调用一次钱**：打开不调用；只有用户发送才请求。
- **不新做样式体系**：引用用 `Line` / `Muted` 两档灰，输入框复用现有 BEM 组件。

## 界面与文案

| 位置 | 文案 |
| --- | --- |
| 反馈操作行 | `加入错题本` · `追问`（描边按钮，最右） |
| 面板副标题 | `关于这次检查` |
| 引用 | 面板副标题 `关于这次检查 · 第 2 次`；正文一行 `「wake」缺少第三人称单数 → wakes`，右侧 `移除` |
| 空态引导 | `这条反馈里，哪一块没看懂？` · `直接问就行，只解释这次检查。` |
| 输入框 | `问点什么…`（有回答后：`继续问…`） |
| 缺 key | `小EI 需要一个模型 key` + `去设置` |
| 失败 | `这次没连上，再试一次` + `重试` |
| 反馈已更新 | `你重新检查过` + `用最新反馈` |

- 产品界面里不引入新的强调色：只用 `Accent` 本身。流程/取舍那几张说明画板里的 `#E6DFFB` / `#DED6FA` / `#D9D0FA`（轨道与编号）和 `#B4384A`（失败示意）只属于画板标注，不进组件。
- 不写免责声明：「不会改你的答案 / 不会自动写错题本」由结构保证（追问本身没有写入口），
  不靠文案解释；唯一会写 vault 的，是学习者自己点「加入错题本」的知识点卡
  （[knowledge-card.md](knowledge-card.md)）。规则见 AGENTS §1.2。
- 不用「Ask more」这类英文按钮：界面语言是中文，动词用「追问」。
- 引用只有一行：不解释「已带上什么」，需要时可以点「移除」换成自由对话。

## 视觉（本版）

只改了两处，不引入新的视觉语言：

- **反馈操作行**：在原来的「加入错题本」右侧加一个描边按钮「追问」；pass 的反馈只显示
  「追问」，needs_work 两个都显示。颜色、字号、圆角都沿用 `.el-btn`。
- **面板引用**：顶栏副标题从「英语学习助手」换成「关于这次检查 · 第 2 次」；下面一条 44px
  高的引用行，左侧 2px 竖线 + 一行灰字（超长省略）+「移除」，不做底色卡片、不带头像、
  不放推荐问法。
- 空态只留一句「这条反馈里，哪一块没看懂？」和一句范围说明，下面是原来的输入框。

## 状态

- **加载**：发送后输入框禁用、按钮变「停止」；回答流式出现（沿用现有 `AiMessage`）。
- **空**：一句引导 + 输入框，没有推荐问法。
- **错误**：一行错误 + 重试；不自动重试。
- **禁用**：没有 key 时不禁用入口，进入面板的缺 key 态。
- **深浅色**：全部走 Obsidian 变量 / Echo 变量；上下文条在深色用 `background-secondary`。
- **窄屏**：底部 sheet，56% 屏高；键盘弹起时按 `--keyboard-height` 上移（复用 `usePanelViewport`）。

## 代码分层

```
src/core/practice/askContext.ts        buildAskContext() + askQuote()（纯函数）
src/core/practice/askContext.test.ts
src/platform/ai/prompt.ts              buildAskInstructions(context)：把快照拼成 system 段
src/platform/ai/prompt.test.ts
src/platform/ai/ask.ts                 createAskTransport(getConfig, getApiKey, getContext)
src/app/ai/AskEiContext.tsx            useAskEi()：页面把一条检查交给小EI
src/app/ai/AiHost.tsx                  askAbout() / clearContext()（ref）
src/app/ai/AiQuote.tsx                 面板顶部的一行引用 + 移除
src/app/ai/AiPanel.tsx                 接收 context；副标题、空态、引用
src/app/practice/TranslateResult.tsx   反馈操作行（加入错题本 / 追问）
src/app/practice/TranslateRunner.tsx   把屏幕上的那次检查做成快照
```

- 传输层只在 `sendMessages` 里重建 agent 时拼 `instructions`，不改消息列表——日志里只有
  用户真正问的话；上下文不落盘。
- 快照在 `core/` 里生成，纯函数、可测；面板不 import 任何练习组件。
- 页面通过 `AskEiProvider` 拿 `askAbout`，不 import 面板；`AiHost` 用 ref 暴露
  `askAbout(context)` 与 `clearContext()`。
- 离开练习页时 `App` 重置引用与对话；换句时练习页做同样的事：一条对话只属于一句检查。

## 已知限制（v1）

- 引用是点「追问」那一刻的快照：之后重新检查，面板不会自动换成新结果；再点一次「追问」
  才会更新。设计里的「用最新反馈」留到下一版。
- 同一句重新检查后再点「追问」会开新对话（`checkNo` 变了，旧回答基于旧反馈）；同一句同一次检查内继续问则保留。
- 追问不落盘、不改答案；唯一会写 vault 的是小EI 建议卡里的「加入错题本」（见 knowledge-card.md）。
- 画板 `03/04` 里的头像与圆形发送是视觉提案；实现沿用了现有面板的标题和「发送」文字按钮，
  没有为了这一版改面板 chrome。

## 风险与取舍

- **面板位置要挪**：现在的 `ai.css` 是 `right: 20px; bottom: 80px`，在练习页会盖住底部的
  「重新检查 / 下一句」。实现时给 `AiPanel` 加一个 `anchor="top"`（追问用），启动器打开仍走
  右下；这是本次唯一的布局改动，不新建面板。
- **浮层会压住卡片右侧一窄条**：380px 面板叠在 880px 卡片上，在任何小于 ~1560px 的窗口
  都会盖住右边留白（不是正文）。放弃「打开时把正文左移」：会让阅读位置跳动，
  也放弃在卡片里长第二个对话框（第二套键盘与滚动）。用面板里的上下文条补偿。
- **回答可能和判词不一致**：模型可能在解释时说「其实这句没错」。缓解：提示词要求以
  这次检查为事实；用户仍可「重新检查」一次。
- **没有推荐问法**：有的用户可能不知道从哪问起——接受。引用本身就是锚点，再加一排按钮会把面板变成选项页。
- **多花一次钱**：只有用户点问题才发生；不在打开时预生成回答。
- **上下文过期**：用户改了答案但没重新检查时，面板问的是旧答案——上下文条标着「第 N 次
  检查」，用户能看出来；不偷偷用草稿。

## 参考

- [Microsoft HAX · Guidelines for Human-AI Interaction](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/)
- [NN/g · Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
- [Duolingo · Explain My Answer is now free](https://blog.duolingo.com/explain-my-answer-now-free/)
- [Apple HIG · Popovers](https://developer.apple.com/design/human-interface-guidelines/popovers)
- [Material 3 · Bottom sheets](https://m3.material.io/components/bottom-sheets/overview)
- 本仓库：[ask-ei.md](ask-ei.md)、[translate-practice.md](translate-practice.md)
