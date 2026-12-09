import { addIcon, Notice, Plugin } from 'obsidian'
import './styles/index.css'
import { Store } from './platform/store'
import { Secrets } from './platform/secrets'
import { AppView, VIEW_TYPE } from './view'
import { EnglishLearningSettingsTab } from './settings/tab'
import type { AppHost } from './view'
import type { Config } from './types'
import { DEFAULT_CONFIG } from './types'
import type { ConfigStatus } from './platform/config'
import { ICON_ID, ICON_SVG } from './icon'
import { runPracticeShortcut } from './app/practice/shortcuts'
import type { PracticeShortcut } from './app/practice/shortcuts'

export default class EnglishLearningPlugin extends Plugin {
  private store!: Store
  private secrets!: Secrets
  private config: Config = { ...DEFAULT_CONFIG }
  private configStatus: ConfigStatus = { source: 'default' }
  private configWrites: Promise<void> = Promise.resolve()
  private readonly apiKeyListeners = new Set<() => void>()

  async onload(): Promise<void> {
    addIcon(ICON_ID, ICON_SVG)
    this.store = new Store(this.app)
    this.secrets = new Secrets(this.app)

    const stored = await this.store.loadConfig()
    this.config = stored.config
    this.configStatus = {
      source: stored.source,
      ...(stored.savedAt === undefined ? {} : { savedAt: stored.savedAt }),
      ...(stored.incomplete ? { incomplete: true } : {}),
    }
    // 0.1.0 wrote the key into config.json; move it to the keychain and erase it.
    if (typeof stored.apiKey === 'string' && stored.apiKey.trim() !== '') {
      this.secrets.set(stored.apiKey)
      // The key already reached the keychain; a failed cleanup must not block
      // the plugin, and the next load retries the write.
      await this.store.saveConfig(this.config).catch(() => undefined)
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

    this.addRibbonIcon(ICON_ID, 'Echo Loop', () => {
      void this.openApp()
    })

    this.addCommand({
      id: 'open-app',
      name: 'Open',
      icon: ICON_ID,
      callback: () => {
        void this.openApp()
      },
    })

    // Replay/previous/next as global commands: usable from desktop hotkeys and
    // the command palette. callback (not checkCallback) keeps them listed when
    // no practice is mounted; the command then explains what to open.
    this.addCommand({
      id: 'replay-sentence',
      name: 'Replay sentence',
      callback: () => this.practiceShortcut('replay'),
    })
    this.addCommand({
      id: 'previous-sentence',
      name: 'Previous sentence',
      callback: () => this.practiceShortcut('previous'),
    })
    this.addCommand({
      id: 'next-sentence',
      name: 'Next sentence',
      callback: () => this.practiceShortcut('next'),
    })
  }

  private practiceShortcut(action: PracticeShortcut): void {
    if (runPracticeShortcut(action)) return
    new Notice('先在听写练习里打开一句话。')
  }

  getConfig(): Config {
    return this.config
  }

  /** Where the current settings came from; diagnostics only, never secrets. */
  getConfigStatus(): ConfigStatus {
    return this.configStatus
  }

  updateConfig(patch: Partial<Config>): Promise<void> {
    this.config = { ...this.config, ...patch }
    // Merge only this patch into the newest copy so a stale device cannot
    // overwrite the models it did not touch. Writes are queued so a slow vault
    // cannot apply an older patch after a newer one.
    const write = this.configWrites
      .then(() => this.store.updateConfig(patch))
      .catch((error: unknown) => {
        // Keep the in-memory value so this session still works, and say clearly
        // that the change will not survive a reload.
        new Notice(
          `设置没有保存成功：${error instanceof Error ? error.message : String(error)}`,
          6000,
        )
      })
    this.configWrites = write
    return write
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

  /** Open Settings → Echo Loop; the app's setup hint links here. */
  private openSettings(): void {
    const host = this.app as unknown as {
      setting?: { open: () => void; openTabById: (id: string) => void }
    }
    if (host.setting === undefined) {
      new Notice('打开 Obsidian 设置 → Echo Loop')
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
}
