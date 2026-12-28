import test from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_TRANSLATE_DRAFT, applyFeedback, isStale } from './translateState'
import type { TranslateFeedback } from '../../core/practice/translate'

const feedback: TranslateFeedback = {
  verdict: 'needs_work',
  summary: '主谓一致。',
  issues: [{ type: 'grammar', quote: 'He walk', problem: '第三人称单数', fix: 'He walks' }],
  corrected: 'He walks to school.',
}

test('a new check resets the card count and records the input it scored', () => {
  const draft = applyFeedback(
    { ...EMPTY_TRANSLATE_DRAFT, input: 'He walk to school.', added: 3 },
    feedback,
  )
  assert.equal(draft.added, 0)
  assert.equal(draft.checkedInput, 'He walk to school.')
  assert.equal(draft.checks, 1)
  assert.equal(draft.feedback, feedback)
})

test('editing after a check makes the feedback stale', () => {
  const draft = applyFeedback({ ...EMPTY_TRANSLATE_DRAFT, input: 'He walk.' }, feedback)
  assert.equal(isStale(draft), false)
  assert.equal(isStale({ ...draft, input: 'He walks.' }), true)
})
