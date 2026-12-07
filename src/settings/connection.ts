import { Setting } from 'obsidian'
import type EnglishLearningPlugin from '../main'
import { makeChat } from '../platform/llm'
import { heading, statusLine } from './ui'

export function renderConnection(containerEl: HTMLElement, plugin: EnglishLearningPlugin): void {
  heading(containerEl, '连接')

  const keyStatus = statusLine(containerEl)
  let latestKey = plugin.getApiKey()
  let keyTimer: number | undefined
  /** Save on a short debounce, but let "测试连接" flush a just-pasted key. */
  const saveKey = (): void => {
    window.clearTimeout(keyTimer)
    plugin.setApiKey(latestKey)
    keyStatus.setText('已保存到本机')
  }
  new Setting(containerEl)
    .setName('API key')
    .setDesc(
      plugin.keychainAvailable()
        ? '存在系统钥匙串（Obsidian SecretStorage），不写进 vault、不同步；每台设备各输一次。'
        : '当前 Obsidian 没有钥匙串 API，密钥只存本机 webview 存储，仍然不会写进 vault。',
    )
    .addText((text) => {
      text.inputEl.type = 'password'
      text.setPlaceholder('sk-…')
      text.setValue(latestKey)
      text.onChange((value) => {
        latestKey = value
        window.clearTimeout(keyTimer)
        keyStatus.setText('保存中…')
        keyTimer = window.setTimeout(saveKey, 500)
      })
    })

  new Setting(containerEl)
    .setName('Base URL')
    .setDesc('任意 OpenAI 兼容端点。')
    .addText((text) =>
      text
        .setPlaceholder('https://api.deepseek.com')
        .setValue(plugin.getConfig().baseUrl)
        .onChange((value) => {
          void plugin.updateConfig({ baseUrl: value })
        }),
    )

  new Setting(containerEl)
    .setName('Model')
    .setDesc('用于切句、翻译和反馈。')
    .addText((text) =>
      text
        .setPlaceholder('deepseek-chat')
        .setValue(plugin.getConfig().model)
        .onChange((value) => {
          void plugin.updateConfig({ model: value })
        }),
    )

  const testStatus = statusLine(containerEl)
  const test = new Setting(containerEl).setName('测试连接').setDesc('用当前配置发一个最小请求。')
  test.addButton((button) => {
    button.setButtonText('测试').onClick(async () => {
      button.setDisabled(true)
      button.setButtonText('测试中…')
      testStatus.setText('测试中…')
      const started = Date.now()
      try {
        saveKey()
        const chat = makeChat(latestKey, plugin.getConfig())
        const result = await chat<{ ok?: boolean }>(
          [
            { role: 'system', content: 'Return only JSON: {"ok":true}' },
            { role: 'user', content: 'ping' },
          ],
          { maxTokens: 20 },
        )
        testStatus.setText(`连接正常 · ${Date.now() - started} ms · 返回 ${JSON.stringify(result)}`)
      } catch (error) {
        testStatus.setText(`失败：${error instanceof Error ? error.message : String(error)}`)
      } finally {
        button.setButtonText('测试')
        button.setDisabled(false)
      }
    })
  })
}
