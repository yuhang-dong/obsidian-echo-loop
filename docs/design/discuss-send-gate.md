# 文章讨论：发送前先检查，改到没有错误才进入对话

日期：2026-12-28
状态：已实现
范围：文章讨论的发送流程、草稿检查、错误展示、发送后对勾；不动聊天内容与文章上下文。
画板：`docs/mockup.fig` 的「8. 讨论发送前检查」页。
前置：[prelearn-listen-discuss.md](prelearn-listen-discuss.md)（文章讨论模式初版）。

## 目标

1. 点击发送后，先由 sidecar 检查这条草稿；有错误时消息**不进入聊天**，主对话模型也不被调用。
2. 解析出现在输入区上方，学习者在原输入框里修改；每次修改后可以再次点发送重新检查。
3. 检查通过且文字没有在检查期间被改动时，这条消息才进入聊天并开始下一轮小EI 回复；
   发出的会话气泡旁保留对勾。
4. 检查失败、主对话失败、检查期间继续编辑都有自己的状态，不静默发送旧文字。

## 依据

| 决定 | 来源 | 用在哪 |
| --- | --- | --- |
| 把错误说明放在发生处，并允许用户修正后再提交 | [GOV.UK Design System · Error message](https://design-system.service.gov.uk/components/error-message/)、[NN/g · 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)（错误预防 / 用户控制） | 解析贴在输入上方；有错时留在输入框继续改 |
| 聊天必须给清楚的状态和下一步，不把用户留在不确定里 | [NN/g · The User Experience of Customer-Service Chat](https://www.nngroup.com/articles/chat-ux/) | 「发送前检查」「正在检查」「建议修改」都有明确状态；检查中按钮显示进行中 |
| 对已经发出的内容做纠正为时已晚 | [NN/g · Progressive Disclosure](https://www.nngroup.com/videos/progressive-disclosure/) | 警告在发送前出现，不进入已经发出的对话气泡 |
| 删除/替换前请用户确认而不是替用户做决定 | [NN/g · 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)（用户控制与自由） | 不自动把 `corrected` 覆盖到输入框；由用户自己改 |

## 决定

1. **一次发送动作就是一次检查。** 输入框下方只有一个「发送」按钮；点击后调用 sidecar，
   先不把草稿写进 `turns`。检查中按钮变成「检查中…」并禁用，输入框仍可编辑。
2. **`verdict === 'ok'` 且当前文字没有被改动时才真正发送。** sidecar 通过后，
   消息进入对话、草稿清空、主对话请求才开始；不会出现“先发出去再看解析”。如果检查期间
   用户又改了文字，这个旧结果直接丢弃，等下一次发送重新检查，避免把旧文字的结论套到新文字上。
3. **有错就停在输入区。** `needs_work` 时，`DiscussReviewCard` 显示在输入框上方：
   最小修改和 1–3 个错误（`grammar / word / meaning / natural`）。草稿不出现在聊天记录里；
   用户可以对照建议在原 textarea 里修改。草稿修改后旧结果标记为过期（“内容已修改，
   发送前会重新检查”），但建议仍然留着方便参考。
4. **发送后保留对勾。** 通过检查的评审对象 attach 到已发送的用户气泡上，显示绿色对勾，
   满足“没有错误时在回复旁加对勾”。主对话模型只看到通过检查的原始消息；不会收到
   sidecar 的修正文本，也不会再跑第二次 sidecar。
5. **错误也分两层。** 草稿检查失败（网络 / 坏 JSON）显示在草稿面板，草稿保留，
   再点发送可重试；主对话失败显示底部错误条，「重试」只重发最后一条已发送消息的回复。
   两类错误不会互相吞掉。
6. **等待下一轮回复时不锁输入框，只禁用发送。** 用户可以先把下一句打好；但输入框
   只有在主对话请求结束后才能提交。所有会话仍然只在内存里，离开页面即清空。

## 状态

- **草稿**：正常输入 → 点击发送 → `checking`（「正在检查这条回复…」）→
  - `ok` 且文字未变：消息进入对话，对勾随气泡出现，小EI 开始输入。
  - `needs_work`：发送前检查面板显示建议修改，草稿保留。
  - 检查失败：面板显示错误，草稿保留，发送按钮恢复。
- **编辑中**：检查结果仍在，但标记过期；下一次发送重新调用 sidecar。
- **检查中修改**：正在飞行的结果会被丢弃，不发送；等按钮恢复后按当前文字重新检查。
- **主对话失败**：用户消息已在对话里并带对勾，底部错误条可重试；不会重新跑草稿检查。

## 数据与接口

- `DraftCheck = idle | checking | ready | error` 只在讨论页内存中。
- `canSendReviewedReply(review, checkedText, draft)` 是纯函数：只有 `ok` 且去首尾空白后
  文字一致才算可以发送；`discussion.test.ts` 覆盖。
- 已发送的 `DiscussTurnView.review` 保留检查结果，用 `verdict === 'ok'` 决定是否显示对勾。
- 没有新增 vault 文件、同步字段或持久化设置；提示词和 sidecar 解析器不变。

## 文件与分层

```
src/app/practice/useDiscussDraft.ts   草稿、发送前检查、编辑过期、检查失败
src/app/practice/useDiscussion.ts     对话 turns、主对话请求、main error 重试、起始开场
src/app/practice/DiscussDraftReview.tsx 发送前检查面板（建议修改 / 检查中 / 失败 / 通过）
src/app/practice/DiscussComposer.tsx   受控输入框；检查中 / 等待回复 / 发送状态
src/app/practice/DiscussBubble.tsx    已发送消息与对勾；不再渲染 sidecar 错误
src/app/practice/DiscussCheckIcon.tsx 共用的对勾图标
src/app/practice/discussionTypes.ts   DraftCheck 与 Discussion 接口
src/core/practice/discussion.ts       canSendReviewedReply()
src/styles/discussion-review.css      发送前检查面板与建议修改卡
src/styles/discussion-composer.css    输入区
```

## 未采用

- **先发送再在已发气泡下检查**：错误已经进入对话，撤回或解释都太晚；本次明确改成发送前。
- **必点两次发送（检查后还要再确认一次）**：无错误的普通回复会多一步；现在一次发送触发检查，
  通过即发出。有错误时才停留在输入区等待修改后再次发送。
- **自动把 `corrected` 覆盖进输入框**：学习者是改写的人；自动替换会剥夺选择，也可能改掉他有意保留的表达。
- **允许“仍然发送”绕过 sidecar**：会和“改到没有错误才发”的目标相反；检查失败也只能重试，不能绕过。
- **每条消息发两次 sidecar**：已发送消息直接复用检查通过的 review 显示对勾。

## 手动验证清单

- 输入一段有语法错误的英文并发送：看不到消息进入聊天、小EI 不开始回复；输入框上方出现
  「发送前检查」和建议修改；草稿仍在原输入框。
- 按建议修改（或自行改成无错误版本）后再次发送：检查通过，消息带对勾进入对话，
  小EI 随后开始下一条；不需要第三次点击。
- 输入一段无错误的英文直接发送：检查通过后直接进入对话并带对勾。
- 在「正在检查」期间修改输入：旧检查结果不会发送；等状态恢复后重新发送，按新文字检查。
- 侧边检查失败：显示检查失败，草稿保留；点发送重试；主对话没有收到未通过的消息。
- 主对话失败：已发送消息仍在，底部错误条重试只补小EI 回复，不重新检查草稿。
- 检查结果与草稿文字不一致时出现过期提示；空输入不能发送；390px 与深色下不溢出。
