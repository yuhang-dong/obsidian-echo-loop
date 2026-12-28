# 更新日志

## 0.15.0 — 2026-12-28

### 错题与反馈

- 题卡答题前不再显示「考点」、参考答案，也不再提供能看到答案的「原错题」入口；检查后才出现。
  出题提示词也要求题干不直接泄露考点（`translate` 的 `mustUse` 仍作为题目要求保留）。
- 中译英一句里出现多个错误点时，每个错误点单独生成一张错题卡；一次点击写回全部卡片，
  卡片只保留当前这一处问题。见 [wrongbook-feedback-fixes.md](docs/design/wrongbook-feedback-fixes.md)。
- 改错题预填原句，直接在原句上修改，不再要求整句重写。
- 训练题检查后的解析可以单独加入错题本；题目、答案、考点和解析一起成为可继续练习的卡片。

### 学习模式

课程「练习方式」新增三种模型辅助模式：

- **预学**：点词查看语境义，长按（或按住 Shift）选词组；模型结合所在句给出中文释义、用法与例句。
- **听力理解**：模型将全文随机切成 2–6 个连续片段并覆盖全文，每段只播放音频、回答一道理解题；
  题干和选项用英文，解析和段落大意用中文。

  > 题干和选项用英文，避免听力理解变成英文阅读题；解析和大意仍用中文，便于答后核对。
  见 [prelearn-listen-discuss.md](docs/design/prelearn-listen-discuss.md)。
- **文章讨论**：小EI 像微信 / WhatsApp 一样用英语推动对话。每条回复发出前先由独立 sidecar
  检查；有错误时分析停在输入区、草稿不进入对话，改到没有错误后才发出并开始下一句。
  通过的回复旁保留对勾。见 [discuss-send-gate.md](docs/design/discuss-send-gate.md)。

### 设计

- 新增 `docs/design/wrongbook-feedback-fixes.md`、`docs/design/prelearn-listen-discuss.md`、
  `docs/design/discuss-send-gate.md`。
- `docs/mockup.fig` 新增「7. 反馈修正与三种学习模式」与「8. 讨论发送前检查」页；
  README 与 `docs/DEVELOPING.md` 补充新练习方式、错误点拆卡和讨论发送门。

## 0.14.0 — 2026-12-22

### 错题本

- 默认按训练次数从少到多排序：「逐个学」从次数最少的卡开始，练完一次后下次自然轮到更生的卡。
  见 [wrongbook-test-mastery.md](docs/design/wrongbook-test-mastery.md)。
- 新增「测试」：从训练次数最多的卡开始逐张出题，整批全对后才询问是否标记「已掌握」；
  确认后卡片移出在学列表、逐个学、测试和课程库计数，进入白板底部折叠的「已掌握」区，
  可「移回」；测试不增加训练次数。
- 出题先诊断错题的最小差异并给出考点（如 `about these aspects` → `for that`），每题带考点；
  每批 3 题至少 2 种题型、至少 1 道产出型，并尽量换新语境。
- 题型从 2 种选择题扩展到 6 种：选择、听力、填空、中译英、改错、听写；填空/改错/听写本地判分，
  中译英提交后由模型按语法、意思和必用表达批改。
- 卡片新增 `mastered` 字段，旧文件缺省按 false 读；同内容重新贴入会重新打开。原
  「已掌握 · 训练 +1」改名「训练 +1」，与真正的掌握分开。
- 修复听力首次点击播放失败与训练题长文本不换行（见
  [wrongbook-learn.md](docs/design/wrongbook-learn.md) 修复记录）。

### 小EI

- 生词、短语、固定表达也可以生成知识点建议卡；回答里有多个值得复习的点时，一次可以推荐多张，
  每张单独确认加入。
- 建议卡仍只提议、不写入；点击「加入错题本」才写入。见
  [knowledge-card.md](docs/design/knowledge-card.md)。

### 设计

- 新增 `docs/design/wrongbook-test-mastery.md`；`docs/mockup.fig` 新增「6. 错题测试与诊断出题」页；
  `docs/design/knowledge-card.md` 补充生词与多条推荐。

## 0.13.1 — 2026-12-14

### 修复

- 为 `useWrongTraining` 的 ESLint 禁用指令补上原因说明，修复社区审阅的
  `Unexpected undescribed directive comment` 报错；无行为变化。

## 0.13.0 — 2026-12-14

### 错题本

- 新增「逐个学」：从第一张错题开始，先看原题，再让 AI 出选择、听力等训练题；每批 3 题，
  检查后立刻显示对错、正确答案和解析，可继续「再出 3 题」，直到点「已掌握」。
  见 [wrongbook-learn.md](docs/design/wrongbook-learn.md)。
- 点「已掌握」记录一次训练（`trained + 1`），卡片留在白板并自动进入下一张；列表原来的
  删除动作改名「移出」，仍保留 5 秒撤销。
- `wrongbook.json` 每张卡新增 `trained` 字段，旧文件缺少时按 0 读；同内容重新贴入保留次数。
- 听力题在点击播放时用本机 Kokoro 合成，音频不落 vault；题目只保存在内存里。覆盖出题中、
  失败、未配模型、空板/最后一张、中途退出和音频失败状态。

### 设计

- 新增 `docs/design/wrongbook-learn.md`，并在 `docs/mockup.fig` 新建「5. 错题逐个学」页；
  白板旧文档补充了新的字段与交互说明。

## 0.12.1 — 2026-12-14

### 修复

- macOS 上打开 Echo Loop 后无法拖动窗口：小EI 的 portal 根节点原来铺满整个窗口，
  被 Obsidian 的 `body.is-frameless > .app-container ~ * { -webkit-app-region: no-drag }`
  标成 no-drag，盖住了标题栏的拖拽区；根节点改为零尺寸，气泡与面板仍固定在视口，
  见 [ask-ei.md](docs/design/ask-ei.md)。

## 0.12.0 — 2026-12-12

### 小EI

- 新增知识点建议卡：回答里出现一条可迁移的规则时，小EI 会用 `suggest_knowledge_card` 提议
  一张「标题 + 一句话规则 + 例句 + 出处」的卡；只有点「加入错题本」才写入白板，不点不写。
  见 [knowledge-card.md](docs/design/knowledge-card.md)。
- 出处由页面按当前检查补，模型不编来源；加入后卡片变「已加入错题本」，失败就地重试。
- 工具只提议、不写入；agent 只走一步，不会因为出卡额外请求模型。

### 修复

- 切换句子后旧追问仍留在面板里：现在换句、重查、离开练习都会清空引用、对话和输入草稿；
  同一句同一次检查内继续问则保留。

### 设计

- `AGENTS.md` §1.3 增加「标注不进布局」：数字标记放在元素外侧，不能作为 flex 子项改掉
  真实界面的文字宽度和按钮位置。
- mockup 新增「4. 知识点入错题本」页（00–07）；标注移到面板右侧留白并加引线。

## 0.11.0 — 2026-12-11

### 中译英

- 反馈底部新增「追问」：把这一次检查（中文原句、我的答案、问题、最小修改、参考写法）带进
  小EI，不用再把反馈复述一遍。打开面板不调用模型，问一句才发一次请求。见
  [ask-more.md](docs/design/ask-more.md)。
- 面板顶部只挂一行引用（第几次检查 + 首条问题），可以「移除」；不预置推荐问法，用户自己问。
- 带引用时小EI 的系统提示只允许依据这次检查回答：不重新批改、不改写答案；离开练习页
  自动清空引用，对话仍只在内存里。

### 设计

- `AGENTS.md` 新增 §1.2 界面自说明、§1.3 数字标记与决定/取舍面板；mockup 新增
  「3. 反馈追问」页（00–07）。

## 0.10.0 — 2026-12-10

### 课程详情

- 练习方式改成两张等权的卡片：一样的结构、一样的尺寸、同一套信息层级，差别只来自状态。
  实心主按钮交给「有未完成进度的那一项」，都没有则不强调——不再因为 `PRACTICES` 的数组
  顺序让听写永远当主角。见 [lesson-detail-v2.md](docs/design/lesson-detail-v2.md)。
- 每个模式显示自己的覆盖度条（`attempted / total`），不再有课程级汇总数字。
- 删掉「先熟悉，再练习」三步引导卡：详情页是高频页，只放当下要做的决定；上手说明属于首启。
- 页头收成一个图标返回 + 两个文字操作（播放整课 / 编辑）。

### 修复

- `PracticeList` 的 `primaryKind` 原取「第一个可用模式」，导致听写永远拿主按钮，即使中译英
  正卡在第 5 句。

### 设计

- 新增 OpenPencil 画布 `docs/mockup.fig`：`1. MLP` 与 `2. 课程详情 v2` 两页。

## 0.9.0 — 2026-12-09

### 错题本（白板）

- 课程库顶栏新增「错题本」：一块全局白板，一张卡就是一次值得回看的错误。卡片只存
  `{ id, content }`，正文是自由 markdown——插件只认 `id`、不解析内容，所以以后让模型
  往正文里写新东西不需要迁移。见
  [wrong-answer-book.md](docs/design/wrong-answer-book.md)。
- 白板页可以「贴一张」自己写、点「已掌握」擦掉（5 秒内可撤销），空板有引导。
- 白板文件读不出来时只提示并拒绝写入，不会把坏文件覆盖成空文件。

### 中译英

- 课程详情的练习方式多了第二项：只给中文，自己写英文，由模型批改语法和漏译，
  不要求和参考写法逐字一致；反馈给出问题片段、改法、最小修改后的句子，以及一种
  参考写法。见 [translate-practice.md](docs/design/translate-practice.md)。
- 判分只有「通过 / 还需要改一改」两档：模型说有问题的结果不会被算成通过，没有给出
  可用批改的结果直接丢弃，不写记录。
- 答错的句子可以一键「加入错题本」，卡片带上中文、我写的、参考写法、最小修改和
  问题列表。
- 有中文的句子才参与练习，没有中文的跳过；断点续练和完成次数与听写共用一套。

### 内部

- markdown 排版从 `.el-ai__text--md` 抽成通用的 `.el-md`，白板卡片和 AI 回答共用
  同一套规则。
- 练习进度按各练习自己的句子列表统计；练习记录、断点、完成次数按练习类型分别读写，
  旧文件照旧能读。

### 文档

- [wrong-answer-book.md](docs/design/wrong-answer-book.md) 重写为白板方案（取代原先
  的派生视图设计），新增 [translate-practice.md](docs/design/translate-practice.md)；
  [practice-modes.md](docs/design/practice-modes.md) 记下「加第二种练习时清单漏了什么」；
  DEVELOPING 同步了新的目录与 `wrongbook.json`。

## 0.8.0 — 2026-12-09

### 修复

- 重载插件后「识别模型」回到 Whisper Base：配置改为按字段合并，本机的
  Whisper / 推理后端选择不再被另一份较新的默认配置覆盖；读不到已保存配置时
  不再用默认值回写；不在 catalog 里的模型/音色 id 会被丢弃，下拉不会显示成
  另一项。诊断信息新增「配置来源」。详见
  [settings-models.md](docs/design/settings-models.md)。

### 小EI

- 右下角入口可以拖开，不再只能挡住正文；位置只在本次会话保留，重载回到默认
  角落。拖动超过 4px 才算拖动、不会误触打开面板；拖不出可视区域；
  `Shift + 方向键` 可微调（WCAG 2.5.7 的非拖动替代）。

### 课程详情

- 改为「练习 / 内容」两个页签：句子列表进「内容」，练习入口不会被长课程推到
  屏幕外；页签吸顶、左右方向键切换，切 tab 不中断整课/单句播放。
- 明确「完成一次」的口径：走到最后一句就算，一轮完成后再开始从第 1 句起；
  跳过的句子只影响「已练 X/Y 句」，完成次数的说明同步写清。不提供按句补练。

### 文档

- 新增 [lesson-detail-tabs.md](docs/design/lesson-detail-tabs.md)、
  [ai-launcher-drag.md](docs/design/ai-launcher-drag.md) 和
  [wrong-answer-book.md](docs/design/wrong-answer-book.md)（错题本设计，
  尚未实现）。

## 0.7.3 — 2026-12-09

### 审阅修复（补 0.7.2）

- 0.7.2 把输入框高度改成 `style.setProperty('--el-ai-input-height', …)`，仍会被
  `obsidianmd/no-static-styles-assignment` 拦下——那条规则连 `setProperty` 一起管。
  现在改成"加 `is-measuring` 类收起 → 量 `scrollHeight` → 用 `setCssProps` 写回"，
  CSS 里同时保留 `height: auto` 的测量态和 120px 上限。
- 新增 `npm run review`：本地跑社区审阅的 `obsidianmd/*` 规则
  （`eslint-plugin-obsidianmd`），不用等市场退回。工具链装在 `.tools/review`，
  首次运行自动安装，因为插件用 TypeScript 7，而 typescript-eslint 8 需要 5/6。
- 动画帧调用统一写成 `window.requestAnimationFrame` / `window.cancelAnimationFrame`，
  `cssPixels` 改用元素自己的 `defaultView`（`obsidianmd/prefer-window-timers`、
  `no-global-this`）。

## 0.7.2 — 2026-12-09

### 审阅修复

- 小EI 输入框不再直接写 `element.style.height`：改成写 CSS 自定义属性
  `--el-ai-input-height`，高度上限留在 `ai-thread.css`（社区审阅的
  `obsidianmd/no-static-styles-assignment`）。
- `minAppVersion` 从 1.7.2 提到 **1.8.7**：本机配置镜像用了
  `app.loadLocalStorage` / `saveLocalStorage`（1.8.7 起提供），旧版本用户继续留在
  0.7.1（`obsidianmd/no-unsupported-api`）。README、试用指南和发布清单同步更新。

## 0.7.1 — 2026-12-08

### 手机

- 修复键盘打开时练习页底部操作行（↻/上一句/检查/下一句）跳到卡片顶部、盖住句号
  和进度条：Obsidian 的浮动导航栏会跟着键盘上移，`--navbar-height` 在键盘打开时把
  键盘高度也算了进去，`--el-safe-bottom` 因此涨到约 400px。现在实测导航栏的真实
  覆盖量（`src/app/mobileInsets.ts` + `useMobileInsets`），键盘收起时留导航栏高度，
  键盘打开时只留导航栏盖在键盘上方的那一段。小EI 入口同一份测量，不再浮到屏幕中间。
- 键盘打开时点操作行不再收起键盘：按钮在 `pointerdown` 里拒绝焦点转移，需要时把焦点
  还给答案框，听写中途点 `↻` 重播可以接着写。
- 清理 CHANGELOG 里重复的「听写」小标题。

## 0.7.0 — 2026-12-08

### 小EI

- 新增学习助手「小EI」：右下角圆形入口，点开是对话面板；回答流式出现，支持
  Markdown、停止和重试。对话只在内存里，关掉即清空，不写 vault。
- 用 AI SDK 在 WebView 内直接跑 agent loop，没有服务端；API key 仍只在本机。
- 手机上是半屏 sheet：跟随 Obsidian 的 `--keyboard-height` 抬到键盘上方，并避开
  底部浮动导航栏；手机上点输入框才弹键盘。
- 入口和面板 portal 到 `document.body`，避免 `.workspace-leaf` 的
  `contain: strict` 让 `position: fixed` 相对 leaf 定位。
- 入口按设备缩放：手机 48px、iPad 60px、iPad Pro 72px。

### 选择与阅读

- 课程句子的英文/中文、听写结果的答案和 diff、小EI 的回答可以选中复制；按钮和
  控件保持不可选。

### 文档

- README 重写为中文用户文档，增加头图、徽章和界面截图；开发、发布和架构内容拆到
  `docs/DEVELOPING.md`，并补上小EI 的实现说明。

### 听写

- 每句一张卡片：重播、语速（0.5×/0.75×/1×/1.25×，保存在本机）和答案在同一个
  卡片里；手机操作行固定在键盘上方，桌面把卡片居中。
- 同一句可以反复修改、反复检查：保留最新 diff/准确率和历史最好成绩，每句的
  草稿在上一句/下一句之间不丢。
- 语音输入改为追加到已有答案，不再覆盖；空转写不改变输入，按钮改为「再录一段」。
- 手机卡片的底部操作栏固定显示 `↻` 重播按钮，键盘打开时也能一键重听；另注册
  `Replay sentence`、`Previous sentence`、`Next sentence` 命令，供硬件键盘、
  桌面快捷键和命令面板使用。
- 修复插件页面被 Obsidian 横向手势翻走：锁定横向滚动，并拦截 workspace 横滑；
  输入框、滑块和长按选择不受影响。
- 按钮的 hover/按压/焦点改用主题 accent，去掉灰色 tap highlight 和灰色焦点环。
- 修复重装/重载后模型选择回到默认值：设置同时写入 vault 的 `config.json` 和设备
  本地镜像，iCloud 短暂不可读时重试，并按 `savedAt` 取较新副本；不会再因为默认
  值重新下载已经下载过的 Whisper/Kokoro 权重。

## 0.6.1 — 2026-12-07

- 修复 Obsidian 审核的 directive 规则：移除没有说明的 `eslint-disable` 注释。

## 0.6.0 — 2026-12-07

### 听写

- 语音输入：录音后在本机用 Whisper 转写，填入同一个可编辑答案框，修改后再检查。
  录音面板带计时和实时电平，转写面板带阶段/模型下载进度和取消；支持 30 秒上限、
  权限错误重试和重新录音。录音只存在内存，不写入 vault、不上传。

## 0.5.0 — 2026-12-07 · Pilot

第一个可以交给外部试用者的构建。Pilot 的关注点是“能不能独立走完建课 → 确认 →
练习”这条主链路，以及出问题时能不能自己恢复。

### 建课

- 文稿建课：模型判断独白/对话、切句、翻译、选择 Kokoro 音色，并合成逐句时间轴。
- 音频建课：Whisper 词级时间戳 → 按语音能量/过零率把边界吸附到真实起止点 →
  模型整理并翻译。支持 30 分钟 / 120MB 以内的音频。
- 文稿 + 音频：以文稿为准，模型把每句对齐到识别片段；对不上的句子用确定性
  token 对齐兜底，仍对不上的插值出可播放的时间段。
- 确认页：逐句范围试听、波形拖动/键盘调整、数值输入兜底；只有展开的句子渲染
  波形，长课程不卡。

### 课程与练习

- 课程库表格、详情页先熟悉再练习、编辑来源/句子、删除确认。
- 听写：中文提示或音频、逐词 diff、准确率。
- 断点续练：按练习类型保存下一句；英文文本改动后旧游标自动失效。
- 完成次数：走完最后一句即计一次完整练习，`完成` 只负责返回。
- 练习记录按课写入 JSONL，带练习类型与 run id。

### 设置与运行时

- 连接测试、Whisper/Kokoro 模型选择、下载/取消/删除本机缓存。
- WebGPU（实验）：Whisper fp16、Kokoro fp32；初始化或探测句失败自动回退 WASM。
- API key 存系统钥匙串（Obsidian 1.11.4+），旧版回退本机 webview 存储，均不写入 vault。
- 缺少 API key 时，课程库和新建页直接给出设置入口。
- 课程列表加载失败、删除失败有就地错误和重试；渲染异常有兜底页，不再白屏。
- 设置 → 关于：版本与可复制的诊断信息（不含 key/vault 路径）。

### 界面

- 插件改名为 **Echo Loop**，id 改为 `echo-loop`；课程数据仍在
  `EnglishLearning/`，API key 沿用，已有课程不需要迁移。
- 新的气泡 + 声波插件图标，用于 ribbon、标签页和命令。
- Pilot 安装包：`npm run release` 产出 `.release/echo-loop-0.6.0.zip`。

### 已知限制

见 [docs/pilot/README.md](docs/pilot/README.md)。Pilot 不包含：更多练习类型、
编辑句子后重新合成、MP3 导出、多设备练习进度合并、完整首启向导。
