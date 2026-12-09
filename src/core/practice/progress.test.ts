import test from 'node:test'
import assert from 'node:assert/strict'
import type { Attempt, DictationAttempt } from '../../types'
import { summarizePractice } from './progress'

function attempt(overrides: Partial<DictationAttempt>): DictationAttempt {
  return {
    kind: 'dictation',
    at: '2026-12-07T10:00:00.000Z',
    index: 0,
    input: 'hello',
    accuracy: 1,
    ops: [],
    ...overrides,
  }
}

test('an empty log reports nothing practiced', () => {
  assert.deepEqual(summarizePractice('dictation', [], [0, 1, 2]), {
    kind: 'dictation',
    attempted: 0,
    total: 3,
  })
})

test('counts distinct sentences and keeps the latest score', () => {
  const summary = summarizePractice(
    'dictation',
    [
      attempt({ index: 0, accuracy: 0.4, at: '2026-12-07T10:00:00.000Z' }),
      attempt({ index: 1, accuracy: 0.7, at: '2026-12-07T10:01:00.000Z' }),
      attempt({ index: 0, accuracy: 0.9, at: '2026-12-07T10:02:00.000Z' }),
    ],
    [0, 1, 2],
  )
  assert.equal(summary.attempted, 2)
  assert.equal(summary.total, 3)
  assert.equal(summary.lastAccuracy, 0.9)
  assert.equal(summary.lastAt, '2026-12-07T10:02:00.000Z')
})

test('revealed answers count as practiced but not as the last score', () => {
  const summary = summarizePractice(
    'dictation',
    [
      attempt({ index: 0, accuracy: 0.8, at: '2026-12-07T10:00:00.000Z' }),
      attempt({
        index: 1,
        accuracy: 0,
        revealed: true,
        at: '2026-12-07T10:01:00.000Z',
      }),
    ],
    [0, 1, 2],
  )
  assert.equal(summary.attempted, 2)
  assert.equal(summary.lastAccuracy, 0.8)
  assert.equal(summary.lastAt, '2026-12-07T10:01:00.000Z')
})

test('ignores indices beyond the edited lesson', () => {
  const summary = summarizePractice(
    'dictation',
    [attempt({ index: 0 }), attempt({ index: 9 })],
    [0, 1],
  )
  assert.equal(summary.attempted, 1)
})

test('a sparse mode counts only the sentences it covers', () => {
  const summary = summarizePractice(
    'translate',
    [
      {
        kind: 'translate',
        at: '2026-12-10T09:00:00.000Z',
        index: 0,
        input: 'He walks to school.',
        verdict: 'pass',
        issues: [],
      },
      {
        kind: 'translate',
        at: '2026-12-10T09:01:00.000Z',
        index: 2,
        input: 'He walk to school.',
        verdict: 'needs_work',
        issues: [
          { type: 'grammar', quote: 'he walk', problem: '主谓一致', fix: 'he walks' },
        ],
      },
      {
        kind: 'translate',
        at: '2026-12-10T09:02:00.000Z',
        index: 9,
        input: '不在本次练习范围内',
        verdict: 'pass',
        issues: [],
      },
    ],
    [0, 2, 5],
  )
  assert.equal(summary.attempted, 2)
  assert.equal(summary.total, 3)
  assert.equal(summary.lastVerdict, 'needs_work')
  assert.equal(summary.lastIssueCount, 1)
  assert.equal(summary.lastAccuracy, undefined)
})

test('dictation accuracy never leaks into the translate summary', () => {
  const summary = summarizePractice(
    'translate',
    [{ kind: 'dictation', at: '2026-12-10T09:00:00.000Z', index: 0, input: 'x', accuracy: 1, ops: [] }],
    [0],
  )
  assert.equal(summary.attempted, 0)
  assert.equal(summary.lastVerdict, undefined)
})
