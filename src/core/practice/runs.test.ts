import test from 'node:test'
import assert from 'node:assert/strict'
import type { PracticeRun, Sentence } from '../../types'
import { parsePracticeState, recordCompletion, resumableRun, scriptSignature } from './runs'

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

const completedRun: PracticeRun = {
  ...run,
  cursor: sentences.length,
  completedAt: '2026-12-07T10:02:00.000Z',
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

test('reads the current state format', () => {
  const state = parsePracticeState({
    runs: { dictation: run },
    completed: { dictation: 3 },
  })
  assert.equal(state.runs.dictation?.cursor, 1)
  assert.equal(state.completed.dictation, 3)
})

test('reads the earlier run-map format and infers one completed pass', () => {
  const active = parsePracticeState({ dictation: run })
  assert.equal(active.runs.dictation?.cursor, 1)
  assert.equal(active.completed.dictation, undefined)

  const completed = parsePracticeState({ dictation: completedRun })
  assert.equal(completed.runs.dictation?.completedAt, completedRun.completedAt)
  assert.equal(completed.completed.dictation, 1)
})

test('infers a completed pass when a completed run has no count yet', () => {
  const state = parsePracticeState({ runs: { dictation: completedRun }, completed: {} })
  assert.equal(state.completed.dictation, 1)
})

test('drops malformed fields instead of failing the detail page', () => {
  assert.deepEqual(parsePracticeState(null), { runs: {}, completed: {} })
  assert.equal(
    parsePracticeState({ runs: { dictation: { ...run, cursor: -1 } } }).runs.dictation,
    undefined,
  )
  assert.equal(
    parsePracticeState({ runs: { dictation: { ...run, kind: 'shadowing' } } }).runs.dictation,
    undefined,
  )
  assert.equal(
    parsePracticeState({ runs: { shadowing: run } }).runs.dictation,
    undefined,
  )
  assert.equal(
    parsePracticeState({ runs: {}, completed: { dictation: -1 } }).completed.dictation,
    undefined,
  )
  assert.equal(
    parsePracticeState({ runs: {}, completed: { dictation: 1.5 } }).completed.dictation,
    undefined,
  )
})

test('keeps a translate run and its count next to the dictation one', () => {
  const translateRun: PracticeRun = { ...run, id: 'run-2', kind: 'translate' }
  const state = parsePracticeState({
    runs: { dictation: run, translate: translateRun },
    completed: { dictation: 1, translate: 2 },
  })
  assert.equal(state.runs.translate?.kind, 'translate')
  assert.equal(state.runs.translate?.cursor, 1)
  assert.equal(state.completed.translate, 2)
  const finished = recordCompletion(state, { ...translateRun, completedAt: completedRun.completedAt })
  assert.equal(finished.completed.translate, 3)
})

test('two modes resume from their own cursor', () => {
  const translateRun: PracticeRun = { ...run, id: 'run-2', kind: 'translate', cursor: 0 }
  const runs = { dictation: run, translate: translateRun }
  assert.equal(resumableRun(runs, 'dictation', sentences)?.cursor, 1)
  assert.equal(resumableRun(runs, 'translate', sentences)?.cursor, 0)
})

test('resumes an unfinished run against the same script', () => {
  assert.equal(resumableRun({ dictation: run }, 'dictation', sentences)?.cursor, 1)
})

test('does not resume a completed, stale or out-of-range run', () => {
  assert.equal(resumableRun({ dictation: completedRun }, 'dictation', sentences), null)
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

test('counts the first completion and ignores a repeated finish for the same run', () => {
  const state = parsePracticeState({ runs: { dictation: run }, completed: { dictation: 2 } })
  const once = recordCompletion(state, completedRun)
  assert.equal(once.completed.dictation, 3)
  assert.equal(once.runs.dictation?.completedAt, completedRun.completedAt)

  const twice = recordCompletion(once, completedRun)
  assert.equal(twice.completed.dictation, 3)
})

test('counts a different run after the previous pass', () => {
  const state = parsePracticeState({
    runs: { dictation: completedRun },
    completed: { dictation: 1 },
  })
  const nextRun: PracticeRun = {
    ...run,
    id: 'run-2',
    startedAt: '2026-12-07T11:00:00.000Z',
  }
  const nextCompleted: PracticeRun = {
    ...nextRun,
    cursor: sentences.length,
    completedAt: '2026-12-07T11:10:00.000Z',
  }
  assert.equal(recordCompletion(state, nextCompleted).completed.dictation, 2)
})
