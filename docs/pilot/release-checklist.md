# Pilot 发布清单

发布人执行。每一步都要有结果，不能靠“应该没问题”。

## 1. 构建与产物

```bash
npm run check        # typecheck + 文件行数 + 20 个测试文件
npm run build        # main.js + styles.css（production，无 source map）
npm run release      # check + build + 打包 + 校验版本/文件/sha256
```

- [ ] `package.json` / `manifest.json` / `package-lock.json` / `versions.json`
      版本一致（`release.mjs` 会拦截不一致）。
- [ ] `manifest.json`：`id = echo-loop`、`isDesktopOnly = false`、
      `minAppVersion` 不低于代码用到的 API：当前是 1.8.7
      （`app.loadLocalStorage` / `saveLocalStorage`）；`workspace.revealLeaf` 只需 1.7.2。
- [ ] `.release/echo-loop-<version>.zip` 根目录只有
      `manifest.json`、`main.js`、`styles.css`、`LICENSE`、`PILOT-README.md`。
- [ ] `main.js` 不含 `sourceMappingURL=`；`styles.css` 非空。
- [ ] 仓库有 `LICENSE`（MIT），`package.json` 的 `license` 与之一致。
- [ ] 记录 zip 的 sha256（`.release/SHA256SUMS.txt`）。

## 2. 安装

- [ ] **全新 vault**：没有 `EnglishLearning/`、没有插件缓存。按 Pilot 指南安装，
      插件能加载，ribbon/命令/标签页图标正常。
- [ ] **已有 vault 升级**：保留 `EnglishLearning/`，替换三个文件后课程、练习记录、
      断点仍在。
- [ ] **旧 id 迁移**：删除 `.obsidian/plugins/english-learning/`，安装到
      `echo-loop/`；课程、API key、断点都还在。
- [ ] **关闭再启用**插件不报错；关闭标签页后 React root 释放，无重复视图。
- [ ] 确认没有把 `.hotreload`、`.release/` 或开发文件带进安装目录。

## 3. 主链路（桌面 + 移动各一遍）

- [ ] 文稿建课：5–10 句 → 切句/翻译/合成 → 确认页逐句试听 → 保存 → 详情页播放。
- [ ] 音频建课：1–2 分钟 MP3 → 识别 → 确认边界 → 保存 → 逐句播放。
- [ ] 文稿 + 音频：对齐结果可播放；对不上的句子有插值时间且提示可编辑。
- [ ] 听写：做 2 句 → 离开 → 「继续」回到同一句 → 走完最后一句 → 「完成 1 次」。
- [ ] 语音输入：允许麦克风 → 说一句 → 停止 → 转写**追加**到已有答案 → 检查；
      再试一次拒绝权限、取消转写和 30 秒自动停止。
- [ ] 同一句先检查一次，改几个词再检查：分数和 diff 更新，最好成绩保留。
- [ ] 上一句/下一句来回切换，每句的答案仍在；0.5×/0.75×/1.25× 都能播放，
      重启后语速保持。
- [ ] 手机键盘打开时，卡片底部操作栏的 `↻` 仍可见，点一下能重播当前句。
- [ ] 在课程库/详情/练习页横向滑动，页面和侧栏都不再跟着横移；输入框选词和
      裁剪滑块仍能拖动。
- [ ] 按钮按压、悬停、键盘焦点是 accent 色，不出现灰色方块或灰色焦点环。
- [ ] 在设置里换 Whisper 模型/Kokoro 后端，关闭再启用插件（或重装），设置仍保留，
      不会去下载默认模型。
- [ ] 修改某一课英文句子后，旧断点失效，不再显示「继续」。
- [ ] 编辑保存后详情页/练习使用新文本；不重新合成时音频仍在。
- [ ] 删除课程二次确认；删除后课程、音频、记录、断点都消失。

## 4. 错误与恢复

- [ ] 没有 API key：课程库显示设置卡片；新建页显示提示；点「打开设置」直达本插件页。
- [ ] 设置 key 后返回课程库，卡片消失（不刷新 Obsidian）。
- [ ] key 错误/网络断开：建课失败信息可读，不丢已输入内容，可重试。
- [ ] 模型下载中断/取消：可以重下；缓存状态与实际一致。
- [ ] 建课过程中取消：进度停止，不写半节课。
- [ ] 手动改坏一个 `lessons/<id>.json`：课程库仍能打开其他课程。
- [ ] 手动改坏 `practice/<id>.runs.json`：练习仍可开始（游标/次数归零）。

## 5. 界面与可访问性

- [ ] 浅色/深色主题下设置卡片、空态、错误文字对比度可读。
- [ ] 390px 宽：卡片按钮换行不溢出，表格/详情不横向滚动。
- [ ] 键盘：Tab 能到「打开设置」，焦点可见；按钮可见文案能说明动作。
- [ ] 触控目标 ≥ 44px（coarse pointer）。
- [ ] 放大字体/窄屏下标题不截断。

## 6. 数据与隐私

- [ ] `EnglishLearning/config.json` 不含 API key。
- [ ] 在 vault 里搜索 `sk-`：只可能出现在用户自己的笔记，不应出现在插件写入的文件。
- [ ] 诊断信息（设置 → 关于 → 复制）不含 key、不含 vault 绝对路径。
- [ ] 删除模型缓存后状态变为「尚未下载」，重新下载可恢复。
- [ ] 语音输入后 `EnglishLearning/media/` 没有新增录音文件。

## 7. 分发

- [ ] zip + `PILOT-README.md` + sha256 一起发给试用者。
- [ ] 保留上一个通过验收的 zip 和对应 commit，出问题可以回滚。
- [ ] 明确告知：先备份 vault；Pilot 删课不可撤销；多设备无冲突合并。
- [ ] 记录试用者设备（macOS / iPad / iPhone）和反馈入口。

## 8. GitHub Release

- [ ] GitHub 仓库 `yuhang-dong/obsidian-echo-loop` 已创建，`origin`
      指向它，`main` 已推送。
- [ ] `versions.json` 有当前版本的 `minAppVersion` 映射；`npm version` 会同时更新
      `package.json`、`manifest.json`、`versions.json`。
- [ ] tag 与 manifest 一致（`0.5.0` 或 `v0.5.0`），推送后 Release workflow 通过。
- [ ] 草稿 release 含 `main.js`、`manifest.json`、`styles.css` 和 pilot zip；
      从草稿下载三个文件，在干净 vault 再装一次。
- [ ] 确认无误后再 publish；保留上一版 release 用于回滚。
