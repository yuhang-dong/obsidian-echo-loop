import type { App } from 'obsidian'
import type { Config } from '../types'
import { parseConfigCopy, safeConfig } from './config'
import type { ConfigCopy } from './config'

/**
 * A device-local copy of the non-secret settings, stored through Obsidian's
 * vault-scoped local storage. It covers a plugin reload before the vault config
 * is readable (iCloud placeholders) and an unload between a settings change
 * and the vault write. It is also this device's authority for the settings
 * that describe the device rather than the account (see `mergeConfigCopies`).
 */
const CONFIG_MIRROR = 'english-learning-config'

export function readConfigMirror(app: App): ConfigCopy | null {
  try {
    const stored: unknown = app.loadLocalStorage(CONFIG_MIRROR)
    // Older builds may hand back the serialized string instead of the value.
    const value = typeof stored === 'string' ? (JSON.parse(stored) as unknown) : stored
    if (typeof value !== 'object' || value === null) return null
    return parseConfigCopy(value)
  } catch {
    return null
  }
}

/**
 * Synchronous so a reload cannot interrupt the device copy. The stored shape
 * stays the flat config older builds wrote, so a downgrade still reads it.
 * Best effort: a full quota or a missing storage API must not take the plugin
 * down, since the vault copy still loads.
 */
export function saveConfigMirror(app: App, config: Config, savedAt?: string): void {
  const value: Record<string, string> = { ...safeConfig(config) }
  if (savedAt !== undefined) value.savedAt = savedAt
  try {
    app.saveLocalStorage(CONFIG_MIRROR, value)
  } catch {
    // The next successful write retries; nothing else depends on this copy.
  }
}
