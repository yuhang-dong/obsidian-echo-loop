import test from 'node:test'
import assert from 'node:assert/strict'
import { mixSpeech } from './mix'
import { encodeWav } from './wav'

test('mixes clips with exact sentence ranges', () => {
  const mixed = mixSpeech(
    [new Float32Array([1, 1]), new Float32Array([1])],
    10,
    { lead: 0, gap: 1, tail: 0 },
  )
  assert.equal(mixed.samples.length, 13)
  assert.deepEqual(mixed.timings, [
    { start: 0, end: 0.2 },
    { start: 1.2, end: 1.3 },
  ])
  assert.equal(mixed.duration, 1.3)
})

test('encodes a mono 16-bit WAV header', () => {
  const wav = encodeWav(new Float32Array([0, 0.5, -0.5]), 24_000)
  const view = new DataView(wav)
  assert.equal(String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3)), 'RIFF')
  assert.equal(view.getUint32(24, true), 24_000)
  assert.equal(view.getUint16(22, true), 1)
  assert.equal(view.getUint16(34, true), 16)
  assert.equal(view.getInt16(44, true), 0)
  assert.ok(view.getInt16(46, true) > 0)
  assert.ok(view.getInt16(48, true) < 0)
})
