import * as React from 'react'
import { ItemView } from 'obsidian'
import type { WorkspaceLeaf } from 'obsidian'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { App } from './app/App'
import type { Config } from './types'
import type { Store } from './platform/store'
import { ICON_ID } from './icon'

export const VIEW_TYPE = 'english-learning-app'

export interface AppHost {
  store: Store
  getConfig: () => Config
  getApiKey: () => string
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
    return 'English Learning'
  }

  getIcon(): string {
    return ICON_ID
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('el-view')
    this.root = createRoot(this.contentEl)
    this.root.render(
      React.createElement(App, {
        store: this.host.store,
        getConfig: this.host.getConfig,
        getApiKey: this.host.getApiKey,
      }),
    )
  }

  async onClose(): Promise<void> {
    this.root?.unmount()
    this.root = null
  }
}
