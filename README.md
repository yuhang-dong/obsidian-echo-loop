<p align="center">
  <img src="docs/assets/hero.svg" alt="Echo Loop：把文稿或录音，变成可以跟读、听写的英语课" width="100%">
</p>

<p align="center">
  <a href="https://github.com/yuhang-dong/obsidian-echo-loop/releases"><img alt="最新版本" src="https://img.shields.io/github/v/release/yuhang-dong/obsidian-echo-loop?style=flat-square&amp;color=7C3AED"></a>
  <a href="https://obsidian.md/plugins?id=echo-loop"><img alt="Obsidian 社区插件" src="https://img.shields.io/badge/Obsidian-%E7%A4%BE%E5%8C%BA%E6%8F%92%E4%BB%B6-7C3AED?style=flat-square"></a>
  <img alt="需要 Obsidian 1.8.7+" src="https://img.shields.io/badge/Obsidian-1.8.7%2B-7C3AED?style=flat-square">
  <img alt="macOS / iPad / iPhone" src="https://img.shields.io/badge/macOS%20%7C%20iPad%20%7C%20iPhone-4B5563?style=flat-square">
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-2EA043?style=flat-square"></a>
</p>

Echo Loop 是跑在 Obsidian 里的英语学习应用。给它一段文稿、一段录音，或者两者一起，
它会做成一条带逐句时间轴的课程；你在波形上核对，再用听写和即时纠错把它练熟。
旁边还有一个随时能问的学习助手「小EI」。

它不是笔记插件，也不会往你的笔记里写东西——课程、录音和练习记录都放在单独的
`EnglishLearning/` 文件夹里。

| 🎧 做课 | 🌊 校对 | ✍️ 练习 |
| :---: | :---: | :---: |
| 文稿、MP3，或两者一起 | 波形拖动 + 精确到秒 | 听写、逐词纠错、断点续练 |

它适合这样的你：

- 有英文播客、课本音频或自己录的音，想逐句精听；
- 有英文文稿，想要一条时间点准确的跟读音频；
- 想用听写和即时反馈练习，而不是只看一遍。

## 安装

Echo Loop 已经上架 Obsidian 社区插件市场。

1. 打开 **设置 → 第三方插件（Community plugins）→ 浏览（Browse）**。
2. 搜索 **Echo Loop**，点「安装」，再「启用」。
3. 点左侧栏的气泡图标打开应用（手机在左侧抽屉里）。

需要 Obsidian 1.8.7 及以上；macOS、iPad 和 iPhone 都能用。社区市场的版本会自动
检查更新，但可能比 GitHub 上的试用包稍旧。

<details>
<summary><b>手动安装（试用包 / 离线）</b></summary>

1. 拿到试用包 `echo-loop-<版本>.zip` 并解压。
2. 在 vault 里新建文件夹 `<vault>/.obsidian/plugins/echo-loop/`，名字必须是
   `echo-loop`。
3. 把 `manifest.json`、`main.js`、`styles.css` 放进这个文件夹。
4. 重启 Obsidian，在「设置 → 第三方插件」里启用 **Echo Loop**。

更细的步骤——从旧版 `english-learning` 升级、在 iPhone 上放置文件、备份提醒——
见 [Pilot 试用指南](docs/pilot/README.md)。

</details>

## 第一次使用

打开 **设置 → Echo Loop**：

1. 填 **API key**。默认是 DeepSeek，也可以换成任意 OpenAI 兼容服务。
   密钥存进系统钥匙串（旧版 Obsidian 存本机），不写进 vault，也不同步——
   每台设备填一次。
2. 点 **测试连接**，确认 key、Base URL 和模型名能通。
3. **Whisper 和 Kokoro** 可以现在下载，也可以等第一次建课时自动下载。
   默认模型约 80MB + 92MB，只存本机，可以在同一页删除。模型和推理后端的选择
   也按设备保存：换设备不会继承这里的选择。

没有 API key 也能打开已有课程、播放和听写；只是不能新建课程或问小EI。

## 做一节课

课程库 → 新建课程，三种来源都支持：

- **只有文稿**：自动判断是单人还是对话，切句、翻译，选好音色后合成一整条课程音频。
- **只有 MP3**：自动识别每句话的起止时间，清理文本并翻译。
- **MP3 + 文稿**：以文稿为准，把每句对到录音的时间点上；录音里没有的句子会保留
  可播放的估算时间，留到校对页修正。

标题可以留空，会自动生成。

## 校对

生成后进入校对页：每句显示英文、中文和时间范围。

- 点「调整时间」打开波形，左右各留 1 秒上下文；
- 拖动两个手柄、点波形移动最近的边界，或用方向键微调；
- 不习惯拖动时，展开「精确值（秒）」直接改数字；
- 确认无误后保存。

只有展开的那一句会渲染波形，长课也不会卡。

## 学习与练习

打开已保存的课程，会先看到完整英文、中文和逐句/整课播放。

课程详情里有五种练习，听写是一句一张卡：

- 有音频时听音，没有音频时看中文提示；
- 输入句子，或点麦克风按钮口述；本机 Whisper 转写只**追加**到答案末尾，
  不会覆盖已经打好的内容；
- Enter 检查，看正确率和逐词差异；之后还可以继续改、再检查；
- 每句的草稿都会保留，上一句/下一句不会丢答案；
- 语速 0.5×–1.25×，跟着设备走，重启后还在；
- 离开后再回来，会从上次那一句继续。

<p align="center">
  <img src="docs/assets/practice.png" alt="听写界面：一句一张卡，检查后显示正确率和逐词差异" width="100%">
  <br>
  <sub>听写：一句一卡，检查后逐词纠错</sub>
</p>

其他练习：

- **中译英**：看中文写英文，模型只挑语法和漏掉的意思；多个错误点可以分别加入错题本。
- **预学**：点单词查语境义，长按（或按住 Shift）选词组；不认识的词可以先查再读。
- **听力理解**：模型把整课随机切成几段，逐段听音频并回答理解题。
- **讨论**：小EI 像聊天一样用英语和你讨论课文；每条回复先检查语法和用词，有错时先改，改到没有错误才会发出。
- **错题本**：练习反馈里的错误和解析都可以加入；按训练次数排序，测试全对后才询问是否已掌握。

## 问小EI

右下角的圆形入口，点开就能问英语问题：

- 回答流式出现，支持 Markdown（列表、行内代码、代码块、引用、表格）；
- 可以随时停止或重试；
- 它看不到你正在看的课程或句子，需要上下文时把句子贴进去；
- 对话只存在当前会话里，关掉就清空，不会写进 vault。

<p align="center">
  <img src="docs/assets/ai.png" alt="小EI 对话面板" width="420">
  <br>
  <sub>小EI：随时问，回答流式出现</sub>
</p>

## 数据与隐私

- 课程、录音、练习记录都在 vault 的 `EnglishLearning/` 里，会随 vault 同步。
- API key 存在系统钥匙串或本机存储，不进 vault、不同步。
- Whisper / Kokoro 模型缓存在本机，不进 vault。
- 录音只在内存里，由本机 Whisper 转写后丢弃，不上传。
- 小EI 的请求直接发给你配置的模型服务（比如 DeepSeek），不经过任何中转服务器；
  对话不落盘。

## 限制

- 音频最长 30 分钟、120MB；文稿最长 12,000 字符，一课最多 120 句文稿或
  250 个识别片段。
- 修改句子不会重新合成 Kokoro 音频，只更新字幕和练习文本。
- 口述答案最长 30 秒，准确率取决于本机 Whisper。
- 两台设备同时练同一课，进度可能互相覆盖；建议一次只在一台设备上练。
- 删除课程会立即删除它的 JSON、音频和练习记录，不可撤销。

## 常见问题

**没有 API key 能用吗？**
能打开已有课程、播放和听写；新建课程、重新生成音频、中译英、预学 / 听力理解 / 讨论、
错题测试和问小EI需要 key。

**第一次为什么下载这么久？**
Whisper 和 Kokoro 要下载到本机（约 80MB + 92MB），之后转写和合成都在本地跑。
建议在 Wi-Fi 下完成。

**可以离线吗？**
模型下载好之后，播放和听写可以离线；建课（切句、翻译）、中译英、预学 / 听力理解 / 讨论、
错题测试和问小EI需要网络。

**为什么生成的音频是 WAV？**
应用没有 MP3 编码依赖，WAV 能直接播放，时间点也精确。

**为什么小EI 不知道我在看哪一句？**
当前版本不会读取页面内容；把句子贴进对话框里，它就能讲解。

**两台设备进度不一致？**
练习进度是普通文件，没有合并逻辑；同时练同一课可能丢一边的进度。

## 开发者

构建、发布、架构、目录结构和数据格式见 [docs/DEVELOPING.md](docs/DEVELOPING.md)；
代码约定见 [AGENTS.md](AGENTS.md)。

## 许可证

MIT — 见 [LICENSE](LICENSE)。
