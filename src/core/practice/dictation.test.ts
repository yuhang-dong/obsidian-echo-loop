import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_PLAYBACK_RATE,
  PLAYBACK_RATES,
  appendTranscript,
  normalizePlaybackRate,
  stepIndex,
} from './dictation'

test('a spoken answer fills an empty box as-is', () => {
  assert.equal(appendTranscript('', '  The city wakes slowly. '), 'The city wakes slowly.')
})

test('a spoken answer appends to what was already typed', () => {
  assert.equal(appendTranscript('The city', 'wakes slowly.'), 'The city wakes slowly.')
})

test('appending keeps one space and drops trailing whitespace', () => {
  assert.equal(appendTranscript('The city  ', '  wakes   slowly. '), 'The city wakes slowly.')
  assert.equal(appendTranscript('The city\n', 'wakes slowly.'), 'The city wakes slowly.')
})

test('an empty transcript never erases the current answer', () => {
  assert.equal(appendTranscript('The city', '   '), 'The city')
  assert.equal(appendTranscript('', ''), '')
})

test('playback speed accepts the offered rates and clamps corrupt values', () => {
  for (const rate of PLAYBACK_RATES) assert.equal(normalizePlaybackRate(rate), rate)
  assert.equal(normalizePlaybackRate('fast'), DEFAULT_PLAYBACK_RATE)
  assert.equal(normalizePlaybackRate(Number.NaN), DEFAULT_PLAYBACK_RATE)
  assert.equal(normalizePlaybackRate(3), DEFAULT_PLAYBACK_RATE)
  assert.equal(normalizePlaybackRate(0.1), DEFAULT_PLAYBACK_RATE)
  assert.equal(normalizePlaybackRate(0.873), 0.87)
})

test('stepIndex stays inside the lesson', () => {
  assert.equal(stepIndex(0, -1, 5), 0)
  assert.equal(stepIndex(4, 1, 5), 4)
  assert.equal(stepIndex(2, 1, 5), 3)
  assert.equal(stepIndex(2, -1, 5), 1)
  assert.equal(stepIndex(0, 1, 0), 0)
})
