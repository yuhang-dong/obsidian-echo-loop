import test from 'node:test'
import assert from 'node:assert/strict'
import type { StoredConfig } from '../types'
import { DEFAULT_CONFIG } from '../types'
import { newerConfig, normalizeStoredConfig, safeConfig } from './config'

test('an old config falls back field by field to the defaults', () => {
  const config = normalizeStoredConfig({ baseUrl: 'https://example.test' })
  assert.equal(config.baseUrl, 'https://example.test')
  assert.equal(config.asrModel, DEFAULT_CONFIG.asrModel)
  assert.equal(config.savedAt, undefined)
})

test('a stored backend and model survive normalization', () => {
  const config = normalizeStoredConfig({
    asrModel: 'onnx-community/whisper-small.en_timestamped',
    asrBackend: 'webgpu',
    ttsBackend: 'webgpu',
    ttsVoice: 'af_bella',
    savedAt: '2026-12-08T12:00:00.000Z',
  })
  assert.equal(config.asrModel, 'onnx-community/whisper-small.en_timestamped')
  assert.equal(config.asrBackend, 'webgpu')
  assert.equal(config.ttsBackend, 'webgpu')
  assert.equal(config.ttsVoice, 'af_bella')
  assert.equal(config.savedAt, '2026-12-08T12:00:00.000Z')
})

test('safeConfig never carries the keychain secret', () => {
  const stored: StoredConfig = { ...DEFAULT_CONFIG, apiKey: 'secret', savedAt: 'x' }
  const safe = safeConfig(stored)
  assert.equal('apiKey' in safe, false)
  assert.equal('savedAt' in safe, false)
})

test('the newer copy wins, and a tie keeps the shared vault copy', () => {
  const vault: StoredConfig = { ...DEFAULT_CONFIG, asrModel: 'vault', savedAt: '2026-12-08T12:00:00.000Z' }
  const mirror: StoredConfig = { ...DEFAULT_CONFIG, asrModel: 'mirror', savedAt: '2026-12-08T12:01:00.000Z' }
  assert.equal(newerConfig(vault, mirror)?.asrModel, 'mirror')
  assert.equal(newerConfig(mirror, vault)?.asrModel, 'mirror')
  const tie: StoredConfig = { ...mirror, savedAt: vault.savedAt }
  assert.equal(newerConfig(vault, tie)?.asrModel, 'vault')
  assert.equal(newerConfig(vault, null)?.asrModel, 'vault')
  assert.equal(newerConfig(null, mirror)?.asrModel, 'mirror')
  assert.equal(newerConfig(null, null), null)
})
