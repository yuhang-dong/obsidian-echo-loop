# Echo Loop · 开发指南

面向维护者和贡献者。用户文档见 [README](../README.md)，代码约定见
[AGENTS.md](../AGENTS.md)，设计记录见 [`docs/design/`](design/)。

## 定位

Echo Loop 是「跑在 Obsidian 里的自有应用」：Obsidian 只提供运行时、WebView 和
vault；leaf 内部的导航、课程库、创建、校对、练习和设置全部由我们实现。它不是
笔记插件，也不遵循 Obsidian 的笔记约定。

插件 id 是 `echo-loop`，但 vault 数据目录保留了旧名 `EnglishLearning/`，钥匙串
条目也沿用旧 id，避免已有用户迁移。

## 技术栈

- TypeScript + React 18，esbuild 打成单个 CJS `main.js`。
- `ItemView` 挂一个 React root；`App` 内部用页面状态机切换课程库 / 创建 / 校对 /
  详情 / 练习，没有路由库。
- Whisper 和 Kokoro 跑在 Web Worker 里（WASM 或 WebGPU），模型缓存在 Cache
  Storage。
- 小EI 用 AI SDK v7 的 `ToolLoopAgent` + `DirectChatTransport`，请求在 WebView
  内直接发出，没有服务端。
- `core/` 是纯逻辑（不 import `obsidian`、不碰 DOM），`platform/` 放 Obsidian /
  网络 / 存储适配器，`app/` 放视图与 hook。

## 环境

- Node 22+（逻辑测试以 node22 为目标打包；`node:test` 运行）。
- Obsidian 1.8.7+（`app.loadLocalStorage` / `saveLocalStorage` 的最低版本，`workspace.revealLeaf` 需要 1.7.2）；钥匙串路径需要 1.11.4+。
- 样式截图需要本机 Chrome（`scripts/preview.mjs` 默认读取
  `/Applications/Google Chrome.app`）。

这台机器上的 npm 缓存属于 root；`npm i` 报 `EPERM` 时用
`npm i --cache ./.npm-cache`。

## 开发命令

```bash
./scripts/dev.sh                              # 监听并复制到默认 vault
VAULT="/path/to/vault" ./scripts/dev.sh       # 复制到另一个 vault
npm run dev                                   # 只构建，不复制
npm run check                                 # 类型检查 + 文件行数 + 逻辑测试
npm run release                               # 检查 + 生产构建 + 试点 zip
npm run preview                               # playground → .preview/preview-light.png
npm run preview -- --theme dark --width 390   # 深色、390px CSS 视口
```

设置 `VAULT` 后，每次成功构建都会复制到
`<vault>/.obsidian/plugins/echo-loop/` 并写入空的 `.hotreload` 标记。在该 vault
安装 [pjeby/hot-reload](https://github.com/pjeby/hot-reload) 后，保存即可生效。
`scripts/deploy.sh` 会写同样的标记；`--no-hotreload` 跳过。

> 每次保存都写 iCloud vault 会造成同步抖动。热重载优先用本地测试 vault，设备
> 检查再用 iCloud vault。

## 目录结构

```
src/main.ts                    插件入口：视图、ribbon、设置页
src/view.tsx                   承载 React 应用的 ItemView
src/app/App.tsx                课程库 + 创建 + 校对 + 练习路由
src/app/Library.tsx            课程库页面
src/app/library/               课程表格和逐行删除确认
src/app/create/                来源表单、处理进度、流程编排
src/app/setup/                 缺 key 配置卡和 API-key 订阅
src/app/practice/              句子卡片、语速控制、run 状态、语音输入、中译英、预学、听力理解、文章讨论
src/app/practice/voice/        麦克风采集、本地 Whisper 输入、状态 hook
src/app/lesson/                学习页和只读课程行
src/app/edit/                  来源编辑与重新载入课程
src/app/review/                确认列表、时间戳字段、保存
src/app/ai/                    小EI 入口、面板、流式状态与 Markdown
src/app/wrongbook/             错题本白板：列表、贴一张、逐个学、测试与掌握归档
src/core/create/               LLM 计划、归一化、确定性对齐
src/core/asr/                  Whisper 词分组
src/core/audio/                WAV 编码、TTS 片段混音、扩展名
src/core/diff.ts               词级 diff 与正确率
src/core/practice/             练习目录、记录解析、进度、断点、中译英判分、预学/听力/讨论提示词
src/core/wrongbook/            白板卡片 {id, content, trained, mastered} 的解析、排序、去重与撤销
src/core/split.ts              确定性切句
src/platform/store.ts          vault JSON / JSONL / 媒体存储
src/platform/secrets.ts        钥匙串 / 设备本地密钥存储
src/platform/ai/               AI SDK transport 与提示词
src/platform/llm.ts            requestUrl + JSON / 纯文本对话
src/platform/speech/           ASR/TTS worker 客户端、听写转写、缓存辅助
src/platform/audio/decode.ts   解码为 16 kHz 单声道 PCM
src/workers/                   内嵌的 Whisper/Kokoro worker
src/settings/                  Obsidian 设置面板，包括「关于」诊断
src/styles/                    tokens、base、layout、components、practice、句子卡、结果、语音、小EI……
docs/pilot/                    测试指南和发布检查表
docs/design/                   交互与视觉的设计记录
.github/workflows/             CI 检查与 tag 触发的 draft release
scripts/release.mjs            本地试点 zip + 版本/manifest 校验
version-bump.mjs               npm version → manifest + versions + 试点指南
versions.json                  插件版本 → minAppVersion
```

## 数据

```
EnglishLearning/
  config.json                 接口地址、共享模型和音色（设备字段见下）
  lessons/<id>.json           课程正文：句子 + 时间戳
  media/<id>.<ext>            上传的 MP3 或合成的 WAV
  practice/<id>.jsonl         只追加的练习记录
  practice/<id>.runs.json     恢复游标 + 完整通过的次数
  wrongbook.json              错题本白板：[{ id, content, trained, mastered }]，content 是自由 markdown
```

- `wrongbook.json` 的 `id` 是卡片句柄，`content` 一律原样读写；排序和归档只读
  `trained` / `mastered`。读取失败时拒绝写入，不把坏文件覆盖成空文件。
- 生成的音频是 WAV：没有 MP3 编码依赖，浏览器可直接播放，时间点精确。
- `config.json` 是同步副本；WebView 存储里还有一份设备本地镜像（不含 key）。
  读取时**按字段合并**：`baseUrl` / `model` / `ttsVoice` 跟随较新的副本，
  `asrModel` / `asrBackend` / `ttsBackend` 以本机镜像为准（权重要各自下载、
  WebGPU 支持各不相同，vault 只给新设备做种子）。vault 里存在配置但读不出来
  时不会用默认值回写，改动会提示「没有保存」。
- 练习进度是普通文件，没有合并逻辑；两台设备同时练同一课会互相覆盖。

## 密钥

API key 绝不写进 vault：

- Obsidian 1.11.4+ 提供 `app.secretStorage` 时进系统钥匙串；
- 更旧的版本退到 webview `localStorage`（每设备一份）；
- 0.1.0 写进 `config.json` 的 key 会在加载时迁移到钥匙串并从文件删除。

## 小EI 的实现

- `src/platform/ai/ask.ts` 实现一个 `ChatTransport`：每次 `sendMessages` 才读取
  当前配置和 key、重建 provider 与 `ToolLoopAgent`，所以在设置里换模型/key 后
  下一次提问立即生效；`useChat` 拿到的 transport 引用保持稳定。
- 使用 `DirectChatTransport` 在 WebView 内跑完整 loop，没有 `/api/chat`。目前
  只有流式：`fetch` + SSE；失败直接报错，还没有 `requestUrl` 回落。
- 流式请求是跨域 `fetch`。DeepSeek / OpenAI / 火山方舟都会回显 Origin 并允许
  `authorization`；自建网关如果不返回 CORS 头会失败。
- Markdown 用 `react-markdown` + `remark-gfm`；流式期间用 `remend` 补全未闭合的
  粗体、行内代码和链接，完整回答不改写。代码高亮没有引入（体积原因）。
- 光标归属由 `src/app/ai/streamingState.ts` 决定：只有消息列表最后一条 assistant
  消息可以显示光标，避免新问题提交时旧回答还留着光标。
- 手机上的键盘由 Obsidian 叠加，并写入 `--keyboard-height`；面板用
  `usePanelViewport` 读这个变量（叠加 `visualViewport` 兜底）把半屏 sheet 抬到
  键盘上方，`max-height` 由可见高度限制。手机上不自动 focus，点输入框才弹键盘。
- 手机上的浮动底部导航栏不能按 `--navbar-height` 推算：那条栏会跟着键盘上移，变量在
  键盘打开时把键盘高度也算了进去。`src/app/mobileInsets.ts` 改为实测
  `.mobile-navbar` 相对 `.workspace-split.mod-root` 的覆盖量，`useMobileInsets`
  把结果写成 `--el-safe-bottom` / `--el-keyboard-height`，`src/styles/safe-area.css`
  只消费这两个值，调整页面 padding、练习 sticky 行、入口和面板偏移。规则是键盘收起时
  留 `max(安全区, 导航栏)`，键盘打开时只留导航栏真正盖在键盘上方的那一段。详见
  `docs/design/mobile-insets.md`。
- 练习页底部操作行按钮在 `pointerdown` 里 `preventDefault()`，拒绝焦点从答案框被
  夺走：iOS 上点按钮会收起键盘，听写中途点 `↻` 重播就写不下去了。答案框本来没有
  焦点时点击不会补 focus，避免"点下一句"无故弹键盘。
- 入口和面板通过 `createPortal` 挂到 `document.body`：`.workspace-leaf` 的
  `contain: strict` 会让 `position: fixed` 相对 leaf 定位，而 leaf 的高度已经扣掉了
  键盘，继续叠加键盘偏移会推过头。portal 之后 fixed 重新相对视口。
- 不持久化：消息只在 `useChat` 的内存里，关闭 leaf 即清空。

## 本地跑社区审阅

```bash
npm run review
```

社区市场退回的错误（`obsidianmd/no-static-styles-assignment`、
`obsidianmd/no-unsupported-api` 这类）来自 `eslint-plugin-obsidianmd`，可以本地跑，
不用等审阅。规则细节：固定值的内联样式算 error——运行时尺寸要用 CSS 自定义属性
+ `setCssProps`（`style.setProperty('--x', …)` 这种直接写在元素上的写法会被拦），
`no-unsupported-api` 则拿 `manifest.json` 的 `minAppVersion` 和 `obsidian` 里各
API 的 `@since` 对比。

工具链装在 `.tools/review`（已忽略），不放进 `devDependencies`：插件用 TypeScript 7
编译，而 7 只有原生编译器、没有 JS API，typescript-eslint 8 又必须配 TypeScript 5/6，
npm 不允许两者共存。所以 `npm run review` 首次会自己装一套独立的（含自己的
TypeScript 6），之后复用。

只有 `obsidianmd/*` 结果当审阅门槛，其它 `@typescript-eslint/*` 严格规则只报数量作
参考。`prefer-active-doc`（`document` → `activeDocument`）这类警告目前保留，因为弹出
窗口语义需要单独验证。

## 构建与发布

`npm run release` 会先跑 `check`，再生产构建，最后打包 `.release/echo-loop-<版本>.zip`
（含 `manifest.json`、`main.js`、`styles.css`、`LICENSE`、`PILOT-README.md`），
并校验版本对、manifest 标志、没有 source map。

GitHub Actions：推送与 `manifest.json` 一致的 tag 会触发
`.github/workflows/release.yml`，重复检查与构建、校验包、对 `main.js` 和
`styles.css` 做 attestation，并创建 **draft** release。

```bash
git tag 0.6.1
git push origin 0.6.1
```

`npm version patch|minor|major` 会同步更新 `package.json`、`manifest.json`、
`versions.json` 和试点指南里的版本号；tag 必须等于 manifest 版本（可带 `v`）。

## 测试与预览

- `npm run check`：`tsc --noEmit` → 文件行数门禁（200 目标，300 上限）→
  逻辑测试。测试用 esbuild 逐个打包 `*.test.ts` 后用 `node:test` 运行。
- `npm run preview` 渲染 `playground/index.html`，用真实 `styles.css` 和复刻的
  Obsidian `button:not(.clickable-icon)` preflight；macOS 上 Chrome 窗口最小
  500px，所以页面放在精确 `--width` 的 iframe 里。
- 纯逻辑改动要补 `*.test.ts`；样式改动用 `npm run preview` 截图检查浅色/深色
  和 390px。

## 已知限制

- 音频最长 30 分钟 / 120MB；文稿 12,000 字符；一课最多 120 句文稿或 250 个
  ASR 片段；超长直接报错，不静默截断。
- 编辑句子不会重新合成 Kokoro 音频；上传音频的课程不受影响。
- MP3 + 文稿里录音没有的句子使用插值时间戳，需要人工校对。
- 波形修正只在 ±1 秒内存在静音↔语音转换时移动边界。
- 口述答案上限 30 秒；没有 `MediaRecorder` 的 WebView 退回键盘。
- 没有 MP3 导出；没有同步冲突合并。
- 小EI 还没有非流式回落；iPhone 上的 SSE 分块和键盘行为仍需要真机验证。

## 设计记录

非平凡交互/视觉改动先写 `docs/design/<slug>.md`：目标、参考（至少两个权威
来源）、采用和放弃的方案。现有记录包括建课、校对、课程详情、听写、语音、
设置页、小EI 等。
