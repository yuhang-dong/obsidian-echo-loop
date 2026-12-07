# Plugin mark: speech bubble + sound bars

日期：2026-12-07
范围：左侧 ribbon 图标、视图标签页图标、命令面板图标。

## 目标

插件原来用 Lucide 的 `book-open`，和大量阅读/笔记插件撞图标，也无法表达
「听英语、做练习」。需要一个自己画的、在 18px 下仍能看懂、不抽象的字面图标。

## 参考

- [Obsidian · Icons](https://docs.obsidian.md/Plugins/User+interface/Icons)：
  `addIcon` 接收不带外层 `<svg>` 的内容，坐标系统必须是 `0 0 100 100`。
- [Lucide 图标设计指南](https://lucide.dev/guide/design/icon-design-guide)：
  24×24 画布、2px 描边、圆角端点/连接；缩放到 100 网格后描边约 8.33。
- [Windows 应用图标设计：Metaphor](https://learn.microsoft.com/en-us/windows/apps/design/style/iconography/app-icon-design)：
  图标应使用清晰、普遍理解的隐喻；只有在找不到字面隐喻时才用抽象符号。
- 转写/语言类产品的常见视觉组合是 **语音气泡 + 声波**（例如
  [transcription icon 参考](https://www.freepixel.com/graphics/transcription-icon)）：
  气泡代表说出来的句子，声波代表音频。这个组合在 18px 下仍保留可辨认的
  外轮廓，不依赖细小内部结构。

## 决策

图标 = **语音气泡 + 三条声波**：

- 气泡是「说出来的英语/一句话」，三条高低不同的声波是「听」；合起来就是
  听英语、练句子。
- 100×100 画布，气泡尾巴在左下；描边 8.33、圆角端点，`currentColor`
  跟随 Obsidian 主题与选中色。
- 三条声波比四条更疏，18px 下仍然能看出「气泡里有声音」；不套额外外框，
  避免变成通用播客/录音图标。
- 同一图标 ID 用在 ribbon、视图标签和命令面板。

```svg
<g fill="none" stroke="currentColor" stroke-width="8.33"
   stroke-linecap="round" stroke-linejoin="round">
  <path d="M50 14c-21 0-38 13-38 29 0 11 7 20 18 25l-4 15 16-9c2 .3 5 .5 8 .5 21 0 38-13 38-29S71 14 50 14z"/>
  <path d="M38 42v12"/>
  <path d="M50 34v28"/>
  <path d="M62 40v16"/>
</g>
```

## 未采用

- **E + 声波字母**（第一版）：更像品牌字母，18px 下声波只剩一个小弯，
  用户反馈「有点抽象」，已替换。
- **声波条 + 铅笔**（第二版）：字面是「听 + 写」，但静止时更像音频编辑/
  报告图标，和听写练习的关系需要脑补。
- `book-open`：通用阅读图标，和插件功能无关。
- 麦克风 + 文本行：清楚，但和所有录音/转写工具撞车。
- 耳机：只表达听，缺少「句子/练习」的对象。
- 气泡 + 单条波浪线：18px 下容易读成笑脸。

## 验证

- 在 96、32、24、18px 以及浅色/深色、ribbon 选中态下渲染检查。
- 按 Obsidian 实际的 `svg viewBox="0 0 100 100"` 包装方式渲染，描边与
  `currentColor` 正常；18px 下描边约 1.5px，和相邻 Lucide 图标一致。
- `npm run check`、`npm run build` 通过。
