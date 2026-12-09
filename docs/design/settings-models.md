# Settings: connection and speech models

日期：2026-12-07

## 目标

让用户不离开 Obsidian 就能：验证 DeepSeek 配置可用、选择并下载 Whisper /
Kokoro 模型。练习流程里的实际调用复用同一份缓存。

## 依据

- 设置页沿用 Obsidian 原生 `PluginSettingTab` / `Setting` 组件（AGENTS §1：
  与 Obsidian 界面相邻时 chrome 跟随宿主习惯）。
- 进度与状态文本紧邻触发按钮，失败信息可操作（NN/g：错误信息就地展示）。
- 模型下载是显式动作，不在首次启动时静默拉取 80MB+（Apple HIG：不要让用户
  在不知情的情况下等待大文件）。

## 决策

1. 设置分三块：连接（key / Base URL / Model / 测试）、Whisper（选模型、下载、
   删除缓存）、Kokoro（选音色、选后端、下载、删除缓存）。
2. 模型缓存按设备，落 Cache Storage，不进 vault；选择写 `config.json`，随
   vault 同步。
3. 下载通过 worker（Blob URL + 内嵌源码）执行，避免阻塞设置页。
4. 暂不做取消下载、断点续传；失败后重试即重新拉取。
5. Whisper 不按平台过滤：Tiny / Base / Small / Medium / Large v3 Turbo 全部
   列出，大小与风险写在说明里，由用户决定；手机选大模型可能 OOM 或极慢。
6. Kokoro 音色表来自 kokoro-js 1.2.1 的 VOICES（28 个英语音色：美音 20、
   英音 8，含性别与官方质量评级）。该包未打包日语/中文等多语种音色，运行时
   也校验这个表，所以先只暴露 28 个；换运行时后再补。
7. Obsidian 渲染进程带 Node `process`，transformers.js 会误判成 Node 并加载
   onnxruntime-node（没有 `wasm` 设备）。worker 在 import 前把
   `process.release.name` 改成 `electron`，强制走 onnxruntime-web；已用
   模拟 Node 环境的 worker 验证（web 1.31，node null）。

## 设置页规范对齐（2026-12-07）

对照 Obsidian 插件指南与 WCAG 后调整：

- 标题改用 `Setting.setHeading()`，不再手写 `h2`。
- 每个异步结果/状态独立成行，`role="status" aria-live="polite"`，不再覆盖设置描述。
- 下载显示 `ProgressBarComponent`、按钮变“下载中…”，可取消（AbortController 终止 worker）。
- 下载期间禁用模型下拉与删除，避免状态错位。
- “删除缓存”用 warning 样式并二次确认。
- 下拉只显示名称，大小/评级放描述行，随选择更新。
- API key 输入后显示“已保存到本机”。

## 推理后端（2026-12-07）

> 同日补充 Kokoro 的 WebGPU 路径；Whisper 部分保持原样。

目标：让愿意用 GPU 的用户少等，同时不让一次失败的 GPU 初始化毁掉课程。

依据：

- 后端能力必须由 `navigator.gpu` + `requestAdapter()` 探测，不能按平台猜；
  Obsidian 是否开启 WebGPU 由宿主决定，插件只能报告并回退。
  [MDN: GPU.requestAdapter](https://developer.mozilla.org/en-US/docs/Web/API/GPU/requestAdapter)
- 长任务的状态要就地可见、失败可操作；沿用设置页已有的 `role="status"`
  状态行与「下载/取消/删除」按钮，不新增自定义控件。
  [GOV.UK: Error messages](https://design-system.service.gov.uk/components/error-message/)
- 破坏性/高成本操作要二次确认；切换后端会要求重新下载数百 MB，
  因此把大小写进模型描述，并保持「下载」显式触发。
  [NN/g: Confirmation dialogs](https://www.nngroup.com/articles/confirmation-dialog/)

决策：

- Whisper 与 Kokoro 各有一个「推理后端」下拉：`WASM（默认）`、
  `WebGPU（实验）`。默认 WASM，避免在未知 GPU 上把课程合成交给实验路径。
- 探测结果显示在选择器下方；没有 adapter 时下拉仍可选，但运行时会回退，
  并明确告诉用户当前实际后端。
- Whisper：WebGPU 用 fp16 ONNX 权重（Small 约 485MB、Medium 约 1.5GB）。
  缓存按 `_fp16.onnx` / `_quantized.onnx` 区分，避免再次出现“只有 tokenizer
  JSON 也算已缓存”的误报。
- Kokoro：WebGPU 只能用 fp32（kokoro-js README 建议 fp32；fp16 在 WebGPU 上
  溢出为 NaN，quantized 不被该 EP 支持），约 326MB。缓存按 `model.onnx`
  与 `model_quantized.onnx` 区分。
- session 创建失败时，worker 在同一 worker 内回退 WASM q8；Kokoro 还会先用
  一句短文本试合成，NaN/静音同样触发回退。实际后端随 ready 消息返回，
  设置页与课程流程都据此显示。
- 未采用的方案：直接上 fp16（下载小一半，但已知输出 NaN）；只按 adapter
  存在与否决定后端（session 仍可能失败）；把回退做成静默（用户会以为在
  用 GPU）。
- 参考实现与已知问题：
  - [kokoro-js README](https://github.com/hexgrad/kokoro-js)：`device: "webgpu"`
    建议 `dtype: "fp32"`。
  - [onnxruntime #29807](https://github.com/microsoft/onnxruntime/issues/29807)：
    Intel Iris Xe 上 Kokoro WebGPU 连 fp32 也可能产出损坏音频，因此该后端
    保持“实验”，默认 WASM。
  - [onnxruntime PR #29599](https://github.com/microsoft/onnxruntime/pull/29599)：
    fp16 MatMul 累加溢出会把 kokoro 输出变成 NaN。

## 已知风险

- Blob worker 依赖 Obsidian WebView 的 CSP；桌面已用 headless Chrome 验证
  worker 可启动，移动端仍需真机确认。
- 模型来自 Hugging Face，国内网络可能慢；后续可加镜像地址。

## 模型选择为什么会被重置（2026-12-09）

**现象**：重载插件后，设置 → Echo Loop →「识别模型」回到默认的 Whisper Base，
但 API key 还在（keychain 不受影响）。怀疑「默认值和已保存值冲突」。

**排查**：`renderAsr` 的下拉只读 `plugin.getConfig()`；Obsidian 的
`DropdownComponent.setValue` 只写 `<select>` 的值，不会触发 `onChange`。所以
下拉显示的就是配置值——问题在读配置，不在渲染。旧 `loadConfig` 按**整份副本**
的 `savedAt` 选赢家，有三个坑：

1. 另一台设备或一次同步写入只要 `savedAt` 更新，就会用它的整份配置覆盖本机的
   Whisper/推理后端选择，即使那份是默认值；
2. `loadConfig` 每次都用「现在」给设备镜像盖章，本机副本反而永远压过其他设备
   后续的真实修改；
3. 两份都读不到时直接返回默认值，之后任意一次设置修改都会把默认值写回
   vault，重置被「固化」。

**修复**：

- **按字段合并**。共享字段（`baseUrl`、`model`、`ttsVoice`）跟随较新副本；
  设备字段（`asrModel`、`asrBackend`、`ttsBackend`）**永远以本机镜像为准**，
  vault 只作为新设备的种子。权重按字段而不是按整份文件，才符合「模型权重是
  每台设备各自下载、WebGPU 支持各不相同」的事实。
- **不再用默认值覆盖**。vault 里存在配置但读不出来时，`loadConfig` 标记
  `incomplete`，`updateConfig` 拒绝写入并报「这次改动没有写入」，内存里的选择
  本次会话继续生效。
- **校验模型/音色 id**。不在当前 catalog 里的 id 在读取时就被丢弃；否则
  `<select>` 找不到匹配项会显示第一项，看起来像「重置成了另一个模型」。
- **镜像时间戳用赢家的 `savedAt`**，不再每次加载都盖「现在」。
- **诊断信息**增加「配置来源: vault / mirror / both / default · savedAt」，下次
  反馈能直接看出是哪一份在生效。

未采用：整份配置都放设备本地（跨设备同步失效）；按设备 id 存多份配置
（迁移和 UI 都复杂）；只在设置页做兜底（治标，vault 仍会被默认值写坏）。

已知取舍：新设备第一次加载会从 vault 继承 `asrModel`，可能触发一次大模型下载；
需要的话可以在后续版本让新设备忽略 vault 里的设备字段。
