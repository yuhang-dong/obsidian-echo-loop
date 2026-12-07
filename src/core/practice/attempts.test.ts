import test from 'node:test'
import assert from 'node:assert/strict'
import { parseAttempt } from './attempts'

const legacy = {
  at: '2026-12-07T10:00:00.000Z',
  index: 2,
  input: 'hello world',
  accuracy: 0.9,
  ops: [{ type: 'equal', text: 'hello world' }],
}

test('reads a legacy attempt without kind as dictation', () => {
  const attempt = parseAttempt(legacy)
  assert.equal(attempt?.kind, 'dictation')
  assert.equal(attempt?.index, 2)
  assert.equal(attempt?.accuracy, 0.9)
})

test('reads a current attempt that already carries its kind', () => {
  assert.equal(parseAttempt({ ...legacy, kind: 'dictation' })?.kind, 'dictation')
})

test('keeps the revealed flag only when it is true', () => {
  assert.equal(parseAttempt({ ...legacy, revealed: true })?.revealed, true)
  assert.equal(parseAttempt({ ...legacy, revealed: false })?.revealed, undefined)
})

test('rejects unknown practice kinds instead of relabelling them', () => {
  assert.equal(parseAttempt({ ...legacy, kind: 'shadowing' }), null)
})

test('keeps an optional run id', () => {
  assert.equal(parseAttempt({ ...legacy, runId: 'run-1' })?.runId, 'run-1')
  assert.equal(parseAttempt({ ...legacy, runId: 7 }), null)
  assert.equal(parseAttempt({ ...legacy, runId: '' }), null)
})

test('rejects malformed records', () => {
  assert.equal(parseAttempt(null), null)
  assert.equal(parseAttempt({ ...legacy, index: -1 }), null)
  assert.equal(parseAttempt({ ...legacy, index: 1.5 }), null)
  assert.equal(parseAttempt({ ...legacy, accuracy: Number.NaN }), null)
  assert.equal(parseAttempt({ ...legacy, accuracy: 2 }), null)
  assert.equal(parseAttempt({ ...legacy, at: '' }), null)
  assert.equal(parseAttempt({ ...legacy, input: 3 }), null)
})

test('tolerates a missing ops array', () => {
  const attempt = parseAttempt({ at: legacy.at, index: 0, input: '', accuracy: 0 })
  assert.deepEqual(attempt?.ops, [])
})
