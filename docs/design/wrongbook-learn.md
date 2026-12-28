# 错题逐个学：AI 出题、答完即看、已掌握 +1

> 2026-12-19 起，排序、测试模式和「已掌握」归档语义以
> [wrongbook-test-mastery.md](wrongbook-test-mastery.md) 为准；卡片新增 `mastered` 字段，
> 原来的「已掌握 · 训练 +1」改名为「训练 +1」。2026-12-28 起，题卡答题前不显示考点和
> 原错题，中译英一错一卡，改错原位编辑，题后解析可加入错题本；见
> [wrongbook-feedback-fixes.md](wrongbook-feedback-fixes.md)。本文保留初版逐个学的上下文。

日期：2026-12-14
状态：已实现（2026-12-14）
范围：错题本顶栏入口、逐张学习、AI 训练题、已掌握次数。
画板：`docs/mockup.fig` 的「5. 错题逐个学」页（00 标题 → 11 取舍）。
前一篇：[wrong-answer-book.md](wrong-answer-book.md)（白板、手动贴和移出）。

## 目标

1. 错题本不再只是一个待擦除的 list：可以从第一张开始，一张一张学。
2. 每张先看原错题，再让 AI 出选择、听力等训练题；做完立刻给答案。
3. 每批 3 题，答完可以再要 3 题，直到学习者点「已掌握」。
4. 点一次「已掌握」，这张卡记录一次训练；之后再学、再点，次数继续 +1。
5. 不保存训练题，不改变卡片正文，不把学习变成新的课程体系。

## 依据

- [Roediger & Karpicke 2006 · Test-enhanced learning](https://journals.sagepub.com/doi/10.1111/j.1467-9280.2006.01693.x)：
  复习要让人产出答案，所以先看原题，再做检索题。
- [NN/g · 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)：
  用户控制与撤销；掌握与否由人决定，不由正确率替用户收尾。
- [WCAG 2.2 · 2.5.8 Target Size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)：
  训练页面的选项与操作保持 44px 命中区；键盘可达、焦点可见。
- 既有约束：[wrong-answer-book.md](wrong-answer-book.md)、[ask-ei.md](ask-ei.md)。
  与 Obsidian 的边界沿用应用程序 chrome 的习惯：页面内容用我们自己的导航和卡片。

## 决定

1. **入口放在白板顶栏，是主动作。** 卡片数为 0 时不出现；有卡时点「逐个学」从第一张开始。
   贴一张、回课程库仍是次级。白板原先只有贴和擦，学习需要一个显眼的起点。
2. **先看原题，再请求模型出题。** 原错题用现有 markdown 渲染，原样展示、原样作为
   出题输入；不解析、不改写。只有点「学完了，开始做题」才发第一次请求，打开页面不扣费。
3. **每批 3 题，题型由模型选。** 支持 `choice`（选择）和 `listening`（听力）；模型还可以
   扩展其他题型，只要解析器认得。本批做完才出现「再出 3 题」，每次点击才是一次新的
   模型请求；失败只手动重试，绝不自动重发。题目只在内存里，退出即丢弃。
4. **作答后立即判分。** 选项检查后当场标出对错、正确答案和解析；判分在本地做，
   解析由出题模型随题返回，不另发一次「判分」请求。
5. **已掌握只记一次训练，不擦卡。** 点「已掌握」使这张卡的 `trained` +1，留在白板，
   自动打开下一张；没有下一张时进入完成态。只有「移出」会把卡片从白板拿掉。
6. **擦除改叫「移出」。** 列表原来的「已掌握」实际是删除，和训练完成混淆；改名后
   两个动作语义分开，移出仍保留 5 秒撤销。
7. **中途退出不计数、不确认。** 已生成的题丢弃，卡片和已有次数不动；学习是低风险
   过程，不需要拦截。已掌握写回失败时就地提示，不前进。
8. **听力用本机 Kokoro 合成。** 朗读文本随题返回，TTS 模型和音频不落 vault；
   播放失败在播放区重试。模型已缓存时题目挂载就在后台准备音频，未缓存时仍只在
   点击播放后加载/合成（见下方修复记录）。

## 修复记录

### 2026-12-15 · 听力播放失败与题面不换行

- **问题 1：听力点击播放失败。** 原实现把 `audio.play()` 放在合成完成后的 effect 里：
  首次点击要先加载/合成，播放发生在异步回调里。WebKit/iOS 要求 `play()` 直接来自
  `click` 等用户手势的同步调用栈，`canplaythrough`/Promise 回调里再 `play()` 会被
  拒绝并抛出 `NotAllowedError`；模型加载的等待也会让用户以为点击无效。
  - 现在：`isModelCached()` 为真时，题目挂载即在本机准备音频（不调用模型 API、
    不产生网络费用），点击播放时音频已就绪，`play()` 直接在点击处理函数里同步执行。
  - 模型未缓存时仍只在点击后开始加载/下载；若异步完成后的自动播放被 WebView 拦下，
    不把它当作失败展示，已生成的音频留在原地等下一次点击。
  - 合成失败与播放失败分别给出可读原因并在原处重试；错误在成功播放后清掉。
  - 依据：[MDN · Autoplay guide](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)
    （浏览器把非用户手势触发的 `play()` 视为自动播放并可能拦截）、
    [WebKit · New video policies for iOS](https://webkit.org/blog/6784/new-video-policies-for-ios/)
    （`play()` 必须直接由 click/touchend 等事件处理器调用，`canplaythrough` 里调用不算）。
- **问题 2：训练题题面/选项不换行、长文本溢出。** 题面、题目指令、选项、解析和
  错题卡正文补上 `overflow-wrap: anywhere` + `white-space: pre-wrap`，并把卡片
  的 flex 子项设为 `min-width: 0`：长英文串（URL、无空格长词）会在任意位置断开，
  模型返回的换行也会保留，窄屏不再横向溢出。
  - 依据：[MDN · overflow-wrap](https://developer.mozilla.org/en-US/docs/Web/CSS/overflow-wrap)、
    [CSS Text Module Level 4 · Overflow Wrapping](https://www.w3.org/TR/css-text-4/#overflow-wrap)。
  - 视觉核对：390px 宽度下长单词题面、选项、解析无横向滚动，见手动验证清单。

## 数据

白板文件仍是 `EnglishLearning/wrongbook.json`，每张卡从两个字段变成三个：

```json
{ "id": "k3f9a2", "content": "**中译英**…", "trained": 2 }
```

- `trained` 是已掌握次数，默认 0；旧文件缺这个字段时按 0 读，不重写正文。
- `content` 仍然是不解析的自由 markdown；训练题不写回卡片。
- `parseCards` 保留非负整数 `trained`，坏值回到 0；`addCard` 遇到同内容卡片时
  保留已有次数；`incrementTrained` 只把目标卡 +1。
- 题目与答案只存在学习页面状态里，关闭页面即清空。

## 学习页状态

- **学习**：显示当前卡、进度、已训练次数；无 API key 时给出设置入口并禁用开始。
- **出题中**：模型返回前保留进度；同一时间只发一个出题请求。
- **生成失败**：显示可操作的错误和手动「重试」；不会自动重试。
- **作答**：选择（或听力选项）选中后点「检查」，立即出现反馈；检查后可继续下一题
  或选择「已掌握」。
- **本批做完**：显示本批答对/答错；「再出 3 题」调用模型，「已掌握 · 训练 +1」写回并
  进入下一张。
- **完成 / 空板**：没有下一张时显示完成态并回白板；白板空时不显示入口。
- **窄屏**：选项纵向铺满，操作按钮保持 44px 以上；深色/浅色跟随 Obsidian 变量。

## 文件与分层

```
src/core/wrongbook/cards.ts          卡片的 trained 解析/累计
src/core/wrongbook/questions.ts      出题提示词、题目类型、JSON 解析与校验
src/app/wrongbook/WrongBoard.tsx     白板入口、移出、撤销
src/app/wrongbook/WrongCardRow.tsx   单张卡（次数 + 移出）
src/app/wrongbook/useWrongCards.ts   文件读写与 incrementTrained
src/app/wrongbook/WrongLearnPage.tsx 逐张学的外壳与切换
src/app/wrongbook/WrongStudyView.tsx 先看原错题
src/app/wrongbook/WrongTrainingView.tsx 出题/加载/失败/题目/批次结束
src/app/wrongbook/WrongQuestionCard.tsx 题目卡与反馈
src/app/wrongbook/WrongQuestionOptions.tsx 选项
src/app/wrongbook/WrongCardContext.tsx 可展开的原错题
src/app/wrongbook/WrongAudioPlayer.tsx 听力播放器
src/app/wrongbook/WrongBatchEnd.tsx  再出题 / 已掌握
src/app/wrongbook/useWrongTraining.ts 一批题的会话状态
src/app/wrongbook/useQuestionAudio.ts 按需合成与播放
src/styles/wronglearn.css             逐张学样式
```

AI 请求经验仍走 `platform/llm.ts` 的 `makeChat`（`requestUrl`、JSON 模式），不新开
网络栈；设置里的模型/key 每次请求时读取。听力合成走现有 `TtsClient` 与
`core/audio/wav.ts`，不写媒体文件。

## 手动验证清单

- 电脑：打开白板 → 逐个学 → 看卡 → 出 3 题 → 选择/听力各答一次 → 立刻看答案 →
  再出 3 题 → 已掌握 → 下一张 → 次数 +1；移出仍可撤销。
- 错误路径：无 key、模型失败、只读/坏白板文件、音频播放失败、中途退出不计数。
- 窄屏和深色：手机宽度下选项、操作按钮和原错题展开都可用；深色跟随 Obsidian。
- 换行：题面含超长英文/URL 和人为换行时，390px 宽度下全部折行且不出现横向滚动。
- 听力：Kokoro 已缓存时进入听力题后先显示「正在准备音频…」，就绪后点击立即播放；
  未缓存时点击才开始准备；准备失败/播放失败显示原因并可重试；被 WebView 拦下的
  延迟自动播放不报错，再点一次可播放。
- iOS/iPadOS 还需在真机走一遍听力播放与安全区。
