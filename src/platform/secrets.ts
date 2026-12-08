import type { App } from 'obsidian'

/** Pre-rename ids: changing them would orphan keys already stored on devices. */
const SECRET_ID = 'english-learning-api-key'
const FALLBACK_KEY = 'english-learning-api-key'

/**
 * The API key must never enter the vault: the vault syncs through iCloud
 * (not end-to-end encrypted) and travels to every device and backup.
 *
 * Obsidian 1.11.4+ exposes `app.secretStorage`, backed by the OS keychain
 * (macOS Keychain, Windows Credential Manager, libsecret). On older builds we
 * fall back to webview localStorage, which is still outside the vault and
 * per-device — weaker, but never synced.
 *
 * This fallback deliberately uses the device-global key instead of
 * `App#saveLocalStorage`: that API is vault-scoped, so switching vaults would
 * silently drop the key. The keychain is device-global as well.
 */
export class Secrets {
  constructor(private readonly app: App) {}

  private get storage():
    | { getSecret(id: string): string | null; setSecret(id: string, secret: string): void }
    | undefined {
    const candidate = (this.app as unknown as {
      secretStorage?: {
        getSecret: (id: string) => string | null
        setSecret: (id: string, secret: string) => void
      }
    }).secretStorage
    return candidate
  }

  /** True when the OS keychain is available (Obsidian >= 1.11.4). */
  available(): boolean {
    return this.storage !== undefined
  }

  get(): string {
    const storage = this.storage
    if (storage !== undefined) {
      try {
        return storage.getSecret(SECRET_ID) ?? ''
      } catch {
        // Fall through to the per-device fallback.
      }
    }
    return localStorage.getItem(FALLBACK_KEY) ?? ''
  }

  set(value: string): void {
    const trimmed = value.trim()
    const storage = this.storage
    if (storage !== undefined) {
      try {
        storage.setSecret(SECRET_ID, trimmed)
        return
      } catch {
        // Fall through to the per-device fallback.
      }
    }
    if (trimmed === '') localStorage.removeItem(FALLBACK_KEY)
    else localStorage.setItem(FALLBACK_KEY, trimmed)
  }
}
