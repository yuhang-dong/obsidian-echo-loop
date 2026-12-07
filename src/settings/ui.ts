import { Setting } from 'obsidian'

/** Obsidian's plugin guide requires setHeading() instead of raw HTML headings. */
export function heading(containerEl: HTMLElement, text: string): void {
  new Setting(containerEl).setName(text).setHeading()
}

/** A polite status line for async results and long operations. */
export function statusLine(containerEl: HTMLElement): HTMLElement {
  const element = containerEl.createEl('p', { cls: 'setting-item-description' })
  element.setAttribute('role', 'status')
  element.setAttribute('aria-live', 'polite')
  return element
}
