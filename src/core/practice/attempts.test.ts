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
  const revealed = parseAttempt({ ...legacy, revealed: true })
  assert.equal(revealed?.kind === 'dictation' && revealed.revealed, true)
  const hidden = parseAttempt({ ...legacy, revealed: false })
  assert.equal(hidden?.kind === 'dictation' && hidden.revealed, undefined)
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
  assert.equal(attempt?.kind, 'dictation')
  if (attempt?.kind !== 'dictation') return
  assert.deepEqual(attempt.ops, [])
})

test('reads a translate attempt with its issues', () => {
  const attempt = parseAttempt({
    kind: 'translate',
    at: '2026-12-10T09:00:00.000Z',
    index: 1,
    input: 'He walk to school.',
    verdict: 'needs_work',
    issues: [{ type: 'grammar', quote: 'he walk', problem: '主谓一致', fix: 'he walks' }],
    corrected: 'He walks to school.',
    summary: '主谓一致。',
  })
  assert.equal(attempt?.kind, 'translate')
  if (attempt?.kind !== 'translate') return
  assert.equal(attempt.verdict, 'needs_work')
  assert.equal(attempt.issues.length, 1)
  assert.equal(attempt.corrected, 'He walks to school.')
})

test('rejects a translate attempt without a verdict', () => {
  assert.equal(parseAttempt({ kind: 'translate', at: '2026-12-10T09:00:00.000Z', index: 0, input: 'x' }), null)
})

test('a stored translate pass that lists issues is read as needs_work', () => {
  const attempt = parseAttempt({
    kind: 'translate',
    at: '2026-12-10T09:00:00.000Z',
    index: 0,
    input: 'x',
    verdict: 'pass',
    issues: [{ type: 'meaning', problem: '漏译', fix: '补一句' }],
  })
  assert.equal(attempt?.kind === 'translate' && attempt.verdict, 'needs_work')
})
