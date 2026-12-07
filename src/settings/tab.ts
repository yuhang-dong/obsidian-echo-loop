import { PluginSettingTab } from 'obsidian'
import type { App } from 'obsidian'
import type EnglishLearningPlugin from '../main'
import { renderConnection } from './connection'
import { renderAsr } from './asr'
import { renderTts } from './tts'
import { renderAbout } from './about'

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
    renderConnection(containerEl, this.plugin)
    renderAsr(containerEl, this.plugin)
    renderTts(containerEl, this.plugin)
    renderAbout(containerEl, this.plugin)
  }
}
