import test from 'node:test'
import assert from 'node:assert/strict'
import { computeWaveform } from './waveform'

test('computes one normalized peak per bin', () => {
  const samples = new Float32Array(1000)
  for (let index = 0; index < 500; index += 1) samples[index] = 0.5
  for (let index = 500; index < 1000; index += 1) samples[index] = 0.25

  const waveform = computeWaveform(samples, 1, 10)
  assert.equal(waveform.binsPerSecond, 10)
  assert.equal(waveform.peaks.length, 10)
  assert.ok(Math.abs(waveform.peaks[0] - 1) < 0.001)
  assert.ok(Math.abs(waveform.peaks[9] - 0.5) < 0.001)
})

test('returns a flat waveform for silence', () => {
  const waveform = computeWaveform(new Float32Array(1000), 1, 10)
  assert.equal(waveform.peaks.length, 10)
  assert.ok(waveform.peaks.every((peak) => peak === 0))
})

test('always has at least one bin', () => {
  const waveform = computeWaveform(new Float32Array(0), 0, 100)
  assert.equal(waveform.peaks.length, 1)
})
