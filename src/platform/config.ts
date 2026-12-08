import type { App } from 'obsidian'
import type { Config, StoredConfig } from '../types'
import { DEFAULT_CONFIG } from '../types'

/**
 * A device-local copy of the non-secret settings, stored through Obsidian's
 * vault-scoped local storage. It covers a plugin reload before the vault config
 * is readable (iCloud placeholders) and an unload between a settings change
 * and the vault write.
 */
const CONFIG_MIRROR = 'english-learning-config'

export function normalizeStoredConfig(parsed: Partial<StoredConfig>): StoredConfig {
  return {
    baseUrl: parsed.baseUrl ?? DEFAULT_CONFIG.baseUrl,
    model: parsed.model ?? DEFAULT_CONFIG.model,
    asrModel: parsed.asrModel ?? DEFAULT_CONFIG.asrModel,
    asrBackend: parsed.asrBackend === 'webgpu' ? 'webgpu' : DEFAULT_CONFIG.asrBackend,
    ttsBackend: parsed.ttsBackend === 'webgpu' ? 'webgpu' : DEFAULT_CONFIG.ttsBackend,
    ttsVoice: parsed.ttsVoice ?? DEFAULT_CONFIG.ttsVoice,
    apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : undefined,
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : undefined,
  }
}

/** The vault file and the mirror never store the keychain secret. */
export function safeConfig(config: Config): Config {
  return {
    baseUrl: config.baseUrl,
    model: config.model,
    asrModel: config.asrModel,
    asrBackend: config.asrBackend,
    ttsBackend: config.ttsBackend,
    ttsVoice: config.ttsVoice,
  }
}

/** Pick the newest copy; on a tie the vault (a) wins, since it is shared. */
export function newerConfig(
  a: StoredConfig | null,
  b: StoredConfig | null,
): StoredConfig | null {
  if (a === null) return b
  if (b === null) return a
  return (b.savedAt ?? '') > (a.savedAt ?? '') ? b : a
}

export function readConfigMirror(app: App): StoredConfig | null {
  try {
    const stored: unknown = app.loadLocalStorage(CONFIG_MIRROR)
    if (stored === null || typeof stored !== 'object') return null
    const parsed = normalizeStoredConfig(stored as Partial<StoredConfig>)
    // The mirror is never allowed to carry the keychain secret.
    return { ...safeConfig(parsed), savedAt: parsed.savedAt }
  } catch {
    return null
  }
}

/** Synchronous so a reload cannot interrupt the device copy. */
export function saveConfigMirror(app: App, config: Config, savedAt: string): void {
  const value: StoredConfig = { ...safeConfig(config), savedAt }
  app.saveLocalStorage(CONFIG_MIRROR, value)
}
