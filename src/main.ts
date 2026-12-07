import { addIcon, Notice, Plugin } from 'obsidian'
import './styles/index.css'
import { Store } from './platform/store'
import { Secrets } from './platform/secrets'
import { AppView, VIEW_TYPE } from './view'
import { EnglishLearningSettingsTab } from './settings/tab'
import type { AppHost } from './view'
import type { Config } from './types'
import { DEFAULT_CONFIG } from './types'
import { ICON_ID, ICON_SVG } from './icon'

export default class EnglishLearningPlugin extends Plugin {
  private store!: Store
  private secrets!: Secrets
  private config: Config = { ...DEFAULT_CONFIG }
  private readonly apiKeyListeners = new Set<() => void>()

  async onload(): Promise<void> {
    addIcon(ICON_ID, ICON_SVG)
    this.store = new Store(this.app)
    this.secrets = new Secrets(this.app)

    // 0.1.0 wrote the key into config.json; move it to the keychain and erase it.
    const stored = await this.store.loadConfig()
    this.config = {
      baseUrl: stored.baseUrl,
      model: stored.model,
      asrModel: stored.asrModel,
      asrBackend: stored.asrBackend,
      ttsBackend: stored.ttsBackend,
      ttsVoice: stored.ttsVoice,
    }
    if (typeof stored.apiKey === 'string' && stored.apiKey.trim() !== '') {
      this.secrets.set(stored.apiKey)
      await this.store.saveConfig(this.config)
    }

    const host: AppHost = {
      store: this.store,
      getConfig: () => this.config,
      getApiKey: () => this.secrets.get(),
      onApiKeyChange: (listener) => this.onApiKeyChange(listener),
      openSettings: () => this.openSettings(),
    }

    this.registerView(VIEW_TYPE, (leaf) => new AppView(leaf, host))
    this.addSettingTab(new EnglishLearningSettingsTab(this.app, this))

    this.addRibbonIcon(ICON_ID, 'English Learning', () => {
      void this.openApp()
    })

    this.addCommand({
      id: 'open-app',
      name: 'Open English Learning',
      icon: ICON_ID,
      callback: () => {
        void this.openApp()
      },
    })
  }

  getConfig(): Config {
    return this.config
  }

  async updateConfig(patch: Partial<Config>): Promise<void> {
    this.config = { ...this.config, ...patch }
    await this.store.saveConfig(this.config)
  }

  getApiKey(): string {
    return this.secrets.get()
  }

  setApiKey(value: string): void {
    this.secrets.set(value)
    for (const listener of this.apiKeyListeners) listener()
  }

  onApiKeyChange(listener: () => void): () => void {
    this.apiKeyListeners.add(listener)
    return () => {
      this.apiKeyListeners.delete(listener)
    }
  }

  keychainAvailable(): boolean {
    return this.secrets.available()
  }

  /** Open Settings → English Learning; the app's setup hint links here. */
  private openSettings(): void {
    const host = this.app as unknown as {
      setting?: { open: () => void; openTabById: (id: string) => void }
    }
    if (host.setting === undefined) {
      new Notice('打开 Obsidian 设置 → English Learning')
      return
    }
    host.setting.open()
    host.setting.openTabById(this.manifest.id)
  }

  async openApp(): Promise<void> {
    const { workspace } = this.app
    const existing = workspace.getLeavesOfType(VIEW_TYPE)[0]
    const leaf = existing ?? workspace.getLeaf(true)
    await leaf.setViewState({ type: VIEW_TYPE, active: true })
    await workspace.revealLeaf(leaf)
  }

  onunload(): void {
    this.app.workspace.detachLeavesOfType(VIEW_TYPE)
  }
}
