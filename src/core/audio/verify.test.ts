import test from 'node:test'
import assert from 'node:assert/strict'
import { inspectAudio, isUsableSpeech } from './verify'

const RATE = 24000

function tone(seconds: number, amplitude = 0.5, rate = RATE): Float32Array {
  const samples = new Float32Array(Math.round(seconds * rate))
  for (let index = 0; index < samples.length; index += 1) {
    samples[index] = Math.sin((2 * Math.PI * 220 * index) / rate) * amplitude
  }
  return samples
}

test('accepts a normal synthesized clip', () => {
  assert.equal(isUsableSpeech(tone(0.6), RATE), true)
})

test('rejects silence', () => {
  assert.equal(isUsableSpeech(new Float32Array(RATE), RATE), false)
})

test('rejects NaN from a broken kernel', () => {
  const samples = tone(0.6)
  samples[100] = Number.NaN
  assert.equal(inspectAudio(samples, RATE).finite, false)
  assert.equal(isUsableSpeech(samples, RATE), false)
})

test('rejects empty and truncated output', () => {
  assert.equal(isUsableSpeech(new Float32Array(0), RATE), false)
  assert.equal(isUsableSpeech(tone(0.02), RATE), false)
})

test('rejects a nonsensical sample rate instead of dividing by it', () => {
  assert.deepEqual(inspectAudio(tone(0.5), 0), { finite: false, peak: 0, rms: 0, seconds: 0 })
})

test('reports peak and rms for a plain sine', () => {
  const check = inspectAudio(tone(1, 0.5), RATE)
  assert.ok(Math.abs(check.peak - 0.5) < 0.01)
  assert.ok(Math.abs(check.rms - 0.5 / Math.SQRT2) < 0.01)
  assert.ok(Math.abs(check.seconds - 1) < 0.001)
})
