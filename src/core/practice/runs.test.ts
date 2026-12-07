import test from 'node:test'
import assert from 'node:assert/strict'
import type { PracticeRun, Sentence } from '../../types'
import { parsePracticeRuns, resumableRun, scriptSignature } from './runs'

const sentences: Sentence[] = [
  { en: 'The city wakes slowly.', zh: '城市慢慢醒来。', start: 0, end: 2 },
  { en: 'A train hums.', zh: '火车低鸣。', start: 2, end: 4 },
]

const run: PracticeRun = {
  id: 'run-1',
  lessonId: 'lesson-1',
  kind: 'dictation',
  script: scriptSignature(sentences),
  cursor: 1,
  startedAt: '2026-12-07T10:00:00.000Z',
  updatedAt: '2026-12-07T10:01:00.000Z',
}

test('the signature ignores timings and translations', () => {
  const edited = sentences.map((sentence) => ({
    ...sentence,
    zh: '改过的翻译',
    start: sentence.start + 0.2,
    end: sentence.end + 0.2,
  }))
  assert.equal(scriptSignature(edited), scriptSignature(sentences))
})

test('editing, reordering or adding sentences changes the signature', () => {
  const base = scriptSignature(sentences)
  assert.notEqual(
    scriptSignature([{ ...sentences[0], en: 'The city wakes.' }, sentences[1]]),
    base,
  )
  assert.notEqual(scriptSignature([sentences[1], sentences[0]]), base)
  assert.notEqual(scriptSignature([...sentences, { en: 'New', zh: '', start: 4, end: 5 }]), base)
})

test('reads a valid run and drops malformed fields', () => {
  const runs = parsePracticeRuns({ dictation: run })
  assert.equal(runs.dictation?.cursor, 1)

  assert.deepEqual(parsePracticeRuns(null), {})
  assert.equal(parsePracticeRuns({ dictation: { ...run, cursor: -1 } }).dictation, undefined)
  assert.equal(parsePracticeRuns({ dictation: { ...run, kind: 'shadowing' } }).dictation, undefined)
  assert.equal(parsePracticeRuns({ dictation: { ...run, script: '' } }).dictation, undefined)
  assert.equal(parsePracticeRuns({ shadowing: run }).dictation, undefined)
})

test('keeps completedAt only when present', () => {
  const completed = { ...run, completedAt: '2026-12-07T10:02:00.000Z' }
  assert.equal(parsePracticeRuns({ dictation: completed }).dictation?.completedAt, completed.completedAt)
})

test('resumes an unfinished run against the same script', () => {
  assert.equal(resumableRun({ dictation: run }, 'dictation', sentences)?.cursor, 1)
})

test('does not resume a completed, stale or out-of-range run', () => {
  assert.equal(
    resumableRun(
      { dictation: { ...run, completedAt: '2026-12-07T10:02:00.000Z' } },
      'dictation',
      sentences,
    ),
    null,
  )
  assert.equal(
    resumableRun(
      { dictation: { ...run, script: scriptSignature([sentences[0]]) } },
      'dictation',
      sentences,
    ),
    null,
  )
  assert.equal(resumableRun({ dictation: { ...run, cursor: 2 } }, 'dictation', sentences), null)
  assert.equal(resumableRun({}, 'dictation', sentences), null)
})
