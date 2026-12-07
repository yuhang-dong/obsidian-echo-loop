import * as React from 'react'
import { ItemView } from 'obsidian'
import type { WorkspaceLeaf } from 'obsidian'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { App } from './app/App'
import { ErrorBoundary } from './app/ErrorBoundary'
import type { Config } from './types'
import type { Store } from './platform/store'
import { ICON_ID } from './icon'

/** Kept from the pre-rename build so open workspace leaves keep restoring. */
export const VIEW_TYPE = 'english-learning-app'

export interface AppHost {
  store: Store
  getConfig: () => Config
  getApiKey: () => string
  /** Subscribe to API key writes so setup hints disappear without a reload. */
  onApiKeyChange: (listener: () => void) => () => void
  /** Open this plugin's settings tab; injected so components stay Obsidian-free. */
  openSettings: () => void
}

/**
 * The app lives in one full-screen leaf. Obsidian supplies a tab, a WebView
 * and the mobile shell; everything inside is ours, including navigation.
 */
export class AppView extends ItemView {
  private root: Root | null = null

  constructor(leaf: WorkspaceLeaf, private readonly host: AppHost) {
    super(leaf)
  }

  getViewType(): string {
    return VIEW_TYPE
  }

  getDisplayText(): string {
    return 'Echo Loop'
  }

  getIcon(): string {
    return ICON_ID
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('el-view')
    this.root = createRoot(this.contentEl)
    this.root.render(
      React.createElement(
        ErrorBoundary,
        null,
        React.createElement(App, {
          store: this.host.store,
          getConfig: this.host.getConfig,
          getApiKey: this.host.getApiKey,
          subscribeApiKey: this.host.onApiKeyChange,
          openSettings: this.host.openSettings,
        }),
      ),
    )
  }

  async onClose(): Promise<void> {
    this.root?.unmount()
    this.root = null
  }
}
