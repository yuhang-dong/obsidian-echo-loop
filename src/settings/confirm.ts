import { Modal, Setting } from 'obsidian'
import type { App } from 'obsidian'
import type { ButtonComponent } from 'obsidian'

function markDestructive(button: ButtonComponent): void {
  if (typeof button.setDestructive === 'function') button.setDestructive()
  else button.setWarning()
}

/** A destructive confirmation that stacks above the settings modal. */
export function confirmDestructive(
  app: App,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
): void {
  new ConfirmModal(app, message, confirmLabel, onConfirm).open()
}

class ConfirmModal extends Modal {
  constructor(
    app: App,
    private readonly message: string,
    private readonly confirmLabel: string,
    private readonly onConfirm: () => void,
  ) {
    super(app)
  }

  onOpen(): void {
    this.contentEl.createEl('p', { text: this.message })
    new Setting(this.contentEl)
      .addButton((button) => button.setButtonText('取消').onClick(() => this.close()))
      .addButton((button) => {
        markDestructive(button)
        button
          .setButtonText(this.confirmLabel)
          .setCta()
          .onClick(() => {
            this.close()
            this.onConfirm()
          })
      })
  }

  onClose(): void {
    this.contentEl.empty()
  }
}
