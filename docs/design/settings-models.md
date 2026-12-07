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
   删除缓存）、Kokoro（选音色、下载、删除缓存）。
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

## 已知风险

- Blob worker 依赖 Obsidian WebView 的 CSP；桌面已用 headless Chrome 验证
  worker 可启动，移动端仍需真机确认。
- 模型来自 Hugging Face，国内网络可能慢；后续可加镜像地址。
