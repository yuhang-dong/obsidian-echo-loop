import test from 'node:test'
import assert from 'node:assert/strict'
import type { AsrSegment } from '../asr/types'
import { alignByTokens, fillMissingTimings, similarity, tokenize } from './tokenAlign'

const segments: AsrSegment[] = [
  { id: 'seg-0', index: 0, text: 'The cat sat on the mat.', start: 0.5, end: 2 },
  { id: 'seg-1', index: 1, text: 'It slept all day.', start: 2.5, end: 4 },
]

test('maps script sentences to ASR segment timestamps', () => {
  const timings = alignByTokens(['The cat sat on the mat.', 'It slept all day.'], segments)
  assert.deepEqual(timings, [
    { start: 0.5, end: 2 },
    { start: 2.5, end: 4 },
  ])
})

test('fills missing ranges in order and stays inside the duration', () => {
  const filled = fillMissingTimings([null, { start: 4, end: 5 }, null], 10)
  assert.equal(filled.length, 3)
  assert.ok(filled[0].end <= filled[1].start)
  assert.ok(filled[1].end <= filled[2].start)
  assert.ok(filled[2].end <= 10)
  assert.ok(filled[2].end > filled[2].start)
})

test('token similarity ignores punctuation, case, and spacing', () => {
  assert.ok(similarity(tokenize('Hello,   WORLD!'), tokenize('hello world')) > 0.9)
  assert.equal(similarity([], ['word']), 0)
})
