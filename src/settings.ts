import { PluginSettingTab, Setting } from 'obsidian'
import type { App } from 'obsidian'
import type EnglishLearningPlugin from './main'

/** The plugin's settings live in Obsidian's own settings pane. */
export class EnglishLearningSettingsTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: EnglishLearningPlugin,
  ) {
    super(app, plugin)
  }

  display(): void {
    const { containerEl } = this
    containerEl.empty()

    new Setting(containerEl)
      .setName('API key')
      .setDesc(
        this.plugin.keychainAvailable()
          ? 'Stored in the OS keychain through Obsidian SecretStorage: never written to the vault, never synced. Enter it once per device.'
          : 'This Obsidian build has no secret storage; the key stays in this device’s webview storage and is still never written to the vault.',
      )
      .addText((text) => {
        text.inputEl.type = 'password'
        text.setPlaceholder('sk-…')
        text.setValue(this.plugin.getApiKey())
        let timer: number | undefined
        text.onChange((value) => {
          window.clearTimeout(timer)
          timer = window.setTimeout(() => {
            this.plugin.setApiKey(value)
          }, 500)
        })
      })

    new Setting(containerEl)
      .setName('Base URL')
      .setDesc('Any OpenAI-compatible endpoint.')
      .addText((text) =>
        text
          .setPlaceholder('https://api.deepseek.com')
          .setValue(this.plugin.getConfig().baseUrl)
          .onChange((value) => {
            void this.plugin.updateConfig({ baseUrl: value })
          }),
      )

    new Setting(containerEl)
      .setName('Model')
      .setDesc('Used for splitting, translation and feedback.')
      .addText((text) =>
        text
          .setPlaceholder('deepseek-chat')
          .setValue(this.plugin.getConfig().model)
          .onChange((value) => {
            void this.plugin.updateConfig({ model: value })
          }),
      )
  }
}
