# Lesson creation and confirmation

日期：2026-12-07
范围：Library → 新建课程 → 处理 → 逐句确认 → 保存 → 课程详情 → 听写；
课程详情页见 [lesson-detail.md](lesson-detail.md)。

## 目标

让用户用一条最短路径把「英文文稿 / MP3 / 两者」变成一节课：每节课都有
可播放音频、带时间戳的句子和中文翻译；保存前能逐句听、改文字、改翻译、
改时间戳。

## 依据

- [GOV.UK Design System · File upload](https://design-system.service.gov.uk/components/file-upload/)：
  文件输入要有持久 label、明确的错误信息，错误要就地说明。
- [GOV.UK Design System · Error summary](https://design-system.service.gov.uk/components/error-summary/)：
  汇总框要求每个错误都能链接到对应字段；本流程的错误多为异步管线失败
  （API key、模型、解码），没有对应字段，因此统一在提交按钮上方用
  `role="alert"` 就地说明，逐句保存错误再带第几句定位。
- [Apple HIG · Progress indicators](https://developer.apple.com/design/human-interface-guidelines/progress-indicators)：
  已知进度用 determinate，未知用 indeterminate；长操作不能让界面看起来卡死。
- [WCAG 2.2 · 2.5.8 Target Size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)：
  触控目标至少 24×24 CSS px；本应用按更严格的 44×44 做。
- [NN/g · Wizard](https://www.nngroup.com/articles/wizard/)：
  只有确实需要分步、且用户能理解步骤总量时才用 wizard；字段少时一个页面更快。
- [ScienceDirect · Audio type: silence detection](https://www.sciencedirect.com/topics/engineering/audio-type)：
  端点检测用短时能量 + 短时过零率、双阈值，20 ms 帧、50% 重叠。
- [lm-audioslicer](https://pypi.org/project/lm-audioslicer/)：
  基于 RMS 的静音检测，在静音区间内部选择切分点。
- [WAI-ARIA APG · Slider (Multi-Thumb)](https://www.w3.org/WAI/ARIA/apg/patterns/slider-multithumb/)：
  两个把手都要是 role=slider，带 aria-valuemin/max/now/valuetext，Tab 顺序固定。
- [WCAG 2.2 · 2.5.7 Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements)：
  拖动必须有单指针替代；文本输入可以作为精确替代。
- [WaveSurfer · Regions plugin](https://wavesurfer.xyz/docs/plugins/regions/)：
  波形 region 的拖动、缩放和点击选择是成熟模式。
- [NN/g · Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)：
  高频、核心的操作应默认出现在初始界面；只有高级或低频功能才适合收进二级界面。

## 决策

1. **一个表单页，不做 wizard。** 只有标题、文稿、音频三个输入，拆成多步只会
   增加点击和上下文切换。三种来源的差异用一段三行说明讲清，而不是三个模式
   切换器。
2. **处理页显示命名阶段 + 进度 + 已用时间。** 模型下载、句数合成有真实进度时用
   determinate 进度条；识别/请求模型时用 indeterminate。单次推理（尤其是
   Medium/Large）没有分块进度，用「已用 mm:ss」证明仍在工作，并常驻
   「取消处理」：取消会 terminate worker、回到表单，不必等它跑完。阶段文案
   写明当前模型和 CPU 推理的可能耗时；Medium/Large 直接提示可能需要数十分钟。
3. **确认页是波形裁剪器 + 可编辑列表。** 每句常驻一条波形，视野至少包含前后
   各 1 秒：拖动两端把手；点击波形把最近端点移过去；方向键 0.05 s、
   Shift+方向键 0.01 s、PageUp/Down 0.5 s、Home/End 到边界。两个把手是独立的
   `role="slider"`，带 `aria-valuemin/max/now/valuetext`，Tab 顺序固定。数字精确值
   收进 `details`，作为 WCAG 2.5.7 的非拖动替代，而不是主交互。改时间是确认页的
   高频主操作，按 NN/g 的 progressive disclosure 原则应默认可见，而不是藏在
   「调整时间」后面；因此波形常驻，不再逐句展开。画布在接近视口时才绘制
   （IntersectionObserver，前后 600px 预取），250 句的课程也不会一次创建几百个
   画布。
4. **文稿是核心数据源（音频+文稿模式）。** 文稿先用确定性 splitter 切成句子；
   `en` 永远来自文稿，模型只返回 `zh` 和对应的 ASR 段 id，不能改写文稿。
   时间戳来自 Whisper 的 **word** 边界（再经波形收紧），而不是 segment 或模型
   生成的数字；句子的边界可以落在同一个 segment 内的两个词之间，避免把下一句的
   第一个词算进上一句。
5. **词级对齐，模型只做翻译和候选。** worker 返回每个词的 timestamp；脚本句子
   用全局词级 DP 对齐到词，段 id 仅作候选。模型返回的段 id 必须递增、连续、
   最多 3 段，并通过文本相似度校验；任一条件不满足就交给词级 DP。模型漏掉某个
   index 时不按数组位置顶替，否则后面每句都会整体平移。词边界再用波形端点
   收紧（word 起点只向前、终点只向后搜索，避免跳到相邻词）；缺失时间戳仍在
   相邻区间内插值。没有 ASR 段就直接报错，不生成假时间戳。
6. **错误就地显示。** 表单错误在提交按钮上方，`role="alert"`；保存校验定位到
   具体第几句；无 key、模型失败、音频解码失败都用可操作的中文说明。
7. **无障碍与移动端。** 文件输入保留原生控件和 label；所有按钮/输入有可见焦点；
   粗指针设备控件至少 44px；进度条有 `role="progressbar"` 和 `aria-valuenow`
   （determinate 时）；异步状态用 `aria-live`。
8. **生成音频用 WAV。** Kokoro 原生输出 24 kHz Float32；WAV 编码只依赖标准
   `DataView`，无需新增 MP3 编码依赖，时间戳由拼接过程直接得到。代价是 vault
   体积比 MP3 大，已写入 README 的已知限制。
9. **自动波形端点微调（音频/混合模式）。** ASR worker 拿到 16 kHz PCM 后，
   用 20 ms 帧、10 ms hop 计算短时 RMS 和过零率；双阈值 + 2/3 帧滞回得到
   语音 run。只在原 Whisper 边界 ±1 s 内存在静音↔语音 transition 时吸附，
   起始留 40 ms、结束留 70 ms；连续语音、开头/结尾没有静音时不吸附，失败回退
   原时间戳。这样不会把一整段连续语音拉成 0→结尾。

## 已知取舍

- 文稿 splitter 不调用模型，避免模型改写文稿；缩写和公司后缀做了启发式处理，
  极端排版仍可能需要用户逐句修正（确认页支持改句子）。
- 音频+文稿时，文稿里存在但录音里没有的句子会被插值到相邻时间区间；用户可在
  确认页改时间戳或删改句子。
- 波形吸附依赖局部静音；连续语音、音乐或强噪声下可能不动作，用户仍可手拖。
- 波形常驻后确认页更长：每句多约 80px；换来的是改时间不用先点开每一句。
- Medium/Large 在 WASM 单线程下对长音频基本不可用；取消是唯一退路，没有后台
  续跑。用户取消后去设置换小模型，表单里的文稿/文件需要重新提供。
- 确认页修改 Kokoro 合成课的英文只影响字幕/练习文本，不重新合成音频；重新合成
  需要重算时间戳，留给后续版本。
- 超长输入直接拒绝（30 分钟 / 12k 字符 / 120 句 / 250 段），不做静默截断。

## 后续

- 保存后按需重新合成被修改的句子，并重算该句时间戳。
- MP3 编码（如果 vault 体积成为问题）。
- 长音频分段处理，而不是要求用户先切分。
