import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_CONFIG } from '../types'
import { mergeConfigCopies, parseConfigCopy, parseVaultCopy, safeConfig } from './config'
import { ASR_MODELS, DEFAULT_ASR_MODEL, TTS_VOICES } from '../core/models/catalog'

const OLDER = '2026-12-08T12:00:00.000Z'
const NEWER = '2026-12-08T12:01:00.000Z'
const SMALL = ASR_MODELS.find((model) => model.id.includes('whisper-small'))?.id
const OTHER_VOICE = TTS_VOICES[3].id

test('nothing stored resolves to the defaults', () => {
  const merged = mergeConfigCopies(null, null)
  assert.deepEqual(merged.config, DEFAULT_CONFIG)
  assert.equal(merged.source, 'default')
  assert.equal(merged.savedAt, undefined)
})

test('a copy fills only the fields it actually stored', () => {
  const copy = parseConfigCopy({ baseUrl: 'https://example.test' })
  assert.deepEqual(copy.fields, { baseUrl: 'https://example.test' })
  assert.equal(copy.savedAt, undefined)

  const merged = mergeConfigCopies(copy, null)
  assert.equal(merged.config.baseUrl, 'https://example.test')
  assert.equal(merged.config.asrModel, DEFAULT_CONFIG.asrModel)
  assert.equal(merged.source, 'vault')
})

test('shared fields follow the newest copy, and a tie keeps the vault', () => {
  const vault = parseConfigCopy({ model: 'vault-model', ttsVoice: OTHER_VOICE, savedAt: OLDER })
  const mirror = parseConfigCopy({ model: 'mirror-model', savedAt: NEWER })
  const merged = mergeConfigCopies(vault, mirror)
  assert.equal(merged.config.model, 'mirror-model')
  // The newest copy does not know the voice, so the other copy still supplies it.
  assert.equal(merged.config.ttsVoice, OTHER_VOICE)

  const tie = parseConfigCopy({ model: 'vault-model', savedAt: NEWER })
  assert.equal(mergeConfigCopies(tie, mirror).config.model, 'vault-model')
})

test('this device keeps its Whisper choice when the vault copy is newer', () => {
  // Regression: a fresh vault write (another device, or a default value synced
  // from elsewhere) used to win on timestamp and reset the dropdown on reload.
  const vault = parseConfigCopy({
    asrModel: DEFAULT_ASR_MODEL,
    asrBackend: 'wasm',
    ttsBackend: 'wasm',
    savedAt: NEWER,
  })
  const mirror = parseConfigCopy({
    asrModel: SMALL,
    asrBackend: 'webgpu',
    ttsBackend: 'webgpu',
    savedAt: OLDER,
  })
  const merged = mergeConfigCopies(vault, mirror)
  assert.equal(merged.config.asrModel, SMALL)
  assert.equal(merged.config.asrBackend, 'webgpu')
  assert.equal(merged.config.ttsBackend, 'webgpu')
})

test('the vault seeds a new device that has no mirror yet', () => {
  const vault = parseConfigCopy({ asrModel: SMALL, asrBackend: 'webgpu', savedAt: NEWER })
  const merged = mergeConfigCopies(vault, null)
  assert.equal(merged.config.asrModel, SMALL)
  assert.equal(merged.config.asrBackend, 'webgpu')
})

test('a removed model or voice id is dropped instead of shown as another option', () => {
  const copy = parseConfigCopy({
    asrModel: 'onnx-community/whisper-gone',
    ttsVoice: 'af_gone',
    asrBackend: 'quantum',
    savedAt: NEWER,
  })
  assert.deepEqual(copy.fields, {})
  assert.equal(copy.savedAt, NEWER)
  const merged = mergeConfigCopies(copy, null)
  assert.equal(merged.config.asrModel, DEFAULT_CONFIG.asrModel)
  assert.equal(merged.config.ttsVoice, DEFAULT_CONFIG.ttsVoice)
  assert.equal(merged.config.asrBackend, DEFAULT_CONFIG.asrBackend)
})

test('a legacy key in the vault copy is handed to the keychain migration', () => {
  assert.equal(parseVaultCopy({ apiKey: 'sk-old' }).apiKey, 'sk-old')
  assert.equal(parseVaultCopy({ model: 'm' }).apiKey, undefined)
  assert.equal(parseVaultCopy(null).apiKey, undefined)
})

test('safeConfig never carries the keychain secret or a timestamp', () => {
  const safe = safeConfig({ ...DEFAULT_CONFIG, apiKey: 'secret', savedAt: 'x' } as never)
  assert.equal('apiKey' in safe, false)
  assert.equal('savedAt' in safe, false)
})
