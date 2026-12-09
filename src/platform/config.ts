import type { Config, SpeechBackend } from '../types'
import { DEFAULT_CONFIG } from '../types'
import { ASR_MODELS, TTS_VOICES } from '../core/models/catalog'

/** Shared by the vault: another device picks these up with the next sync. */
const SYNCED_FIELDS = ['baseUrl', 'model', 'ttsVoice'] as const

/**
 * Owned by this device. Whisper/Kokoro weights are downloaded per device and
 * WebGPU support differs per device, so a copy synced from another machine
 * must never switch them — that is what reset the Whisper choice after a
 * reload when the other copy was older, missing, or written with defaults.
 */
const DEVICE_FIELDS = ['asrModel', 'asrBackend', 'ttsBackend'] as const

/**
 * Only the fields a copy actually stored, and only those that still match the
 * catalogs. A field that is missing or no longer valid (a removed voice, a
 * renamed checkpoint) is dropped instead of being trusted: the settings
 * dropdowns can then never show one model while the config holds another.
 */
export interface ConfigCopy {
  fields: Partial<Config>
  savedAt?: string
}

/** A copy read from `EnglishLearning/config.json`; 0.1.0 kept the key here. */
export interface VaultCopy extends ConfigCopy {
  apiKey?: string
}

export interface ResolvedConfig {
  config: Config
  /** Which copies exist; `both` means they disagreed at least once. */
  source: 'vault' | 'mirror' | 'both' | 'default'
  savedAt?: string
  /**
   * The vault config exists but could not be read. Writing the memory copy
   * back would drop whatever the unreadable file still holds, so callers must
   * refuse to persist.
   */
  incomplete: boolean
}

/** What the last load resolved, without secrets; shown in diagnostics. */
export interface ConfigStatus {
  source: ResolvedConfig['source']
  savedAt?: string
  incomplete?: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined
}

function backend(value: unknown): SpeechBackend | undefined {
  if (value === 'webgpu') return 'webgpu'
  if (value === 'wasm') return 'wasm'
  return undefined
}

function knownId(value: unknown, options: readonly { id: string }[]): string | undefined {
  const id = text(value)
  return id !== undefined && options.some((option) => option.id === id) ? id : undefined
}

/** Reads one stored copy; corrupt or outdated fields simply do not survive. */
export function parseConfigCopy(value: unknown): ConfigCopy {
  if (!isRecord(value)) return { fields: {} }

  const fields: Partial<Config> = {}
  const baseUrl = text(value.baseUrl)
  if (baseUrl !== undefined) fields.baseUrl = baseUrl
  const model = text(value.model)
  if (model !== undefined) fields.model = model
  const asrModel = knownId(value.asrModel, ASR_MODELS)
  if (asrModel !== undefined) fields.asrModel = asrModel
  const asrBackend = backend(value.asrBackend)
  if (asrBackend !== undefined) fields.asrBackend = asrBackend
  const ttsBackend = backend(value.ttsBackend)
  if (ttsBackend !== undefined) fields.ttsBackend = ttsBackend
  const ttsVoice = knownId(value.ttsVoice, TTS_VOICES)
  if (ttsVoice !== undefined) fields.ttsVoice = ttsVoice

  const savedAt = text(value.savedAt)
  return savedAt === undefined ? { fields } : { fields, savedAt }
}

/** The vault file may still carry the 0.1.0 key; main migrates it to keychain. */
export function parseVaultCopy(value: unknown): VaultCopy {
  const copy = parseConfigCopy(value)
  const apiKey = isRecord(value) && typeof value.apiKey === 'string' ? value.apiKey : undefined
  return apiKey === undefined ? copy : { ...copy, apiKey }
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
export function newerCopy(
  a: ConfigCopy | null,
  b: ConfigCopy | null,
): ConfigCopy | null {
  if (a === null) return b
  if (b === null) return a
  return (b.savedAt ?? '') > (a.savedAt ?? '') ? b : a
}

function syncedField<Field extends (typeof SYNCED_FIELDS)[number]>(
  field: Field,
  vault: ConfigCopy | null,
  mirror: ConfigCopy | null,
): Config[Field] {
  const newest = newerCopy(vault, mirror)
  const older = newest === vault ? mirror : vault
  return newest?.fields[field] ?? older?.fields[field] ?? DEFAULT_CONFIG[field]
}

function deviceField<Field extends (typeof DEVICE_FIELDS)[number]>(
  field: Field,
  vault: ConfigCopy | null,
  mirror: ConfigCopy | null,
): Config[Field] {
  // The mirror is this device's own record; the vault only seeds a new device.
  return mirror?.fields[field] ?? vault?.fields[field] ?? DEFAULT_CONFIG[field]
}

/**
 * Field-wise merge, so a partial, stale or freshly synced copy can never reset
 * a choice it does not know about. Device fields stay on this device; shared
 * fields follow the newest copy.
 */
export function mergeConfigCopies(
  vault: ConfigCopy | null,
  mirror: ConfigCopy | null,
): Omit<ResolvedConfig, 'incomplete'> {
  const config: Config = {
    baseUrl: syncedField('baseUrl', vault, mirror),
    model: syncedField('model', vault, mirror),
    asrModel: deviceField('asrModel', vault, mirror),
    asrBackend: deviceField('asrBackend', vault, mirror),
    ttsBackend: deviceField('ttsBackend', vault, mirror),
    ttsVoice: syncedField('ttsVoice', vault, mirror),
  }
  const source: ResolvedConfig['source'] =
    vault !== null && mirror !== null
      ? 'both'
      : vault !== null
        ? 'vault'
        : mirror !== null
          ? 'mirror'
          : 'default'
  const savedAt = newerCopy(vault, mirror)?.savedAt
  return savedAt === undefined ? { config, source } : { config, source, savedAt }
}
