import test from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_DRAFT, applyCheck } from './dictationState'

const outcome = (accuracy: number) => ({ accuracy, ops: [] })

test('a check records the input it scored and counts the attempt', () => {
  const draft = applyCheck({ ...EMPTY_DRAFT, input: 'The city wake slowly' }, outcome(0.75))
  assert.equal(draft.checkedInput, 'The city wake slowly')
  assert.equal(draft.checks, 1)
  assert.equal(draft.best, 0.75)
  assert.equal(draft.result?.accuracy, 0.75)
})

test('checking again after an edit keeps the best score', () => {
  const first = applyCheck({ ...EMPTY_DRAFT, input: 'The city wake slowly' }, outcome(0.75))
  const edited = { ...first, input: 'The city wakes slowly.' }
  const second = applyCheck(edited, outcome(0.5))
  assert.equal(second.checks, 2)
  assert.equal(second.best, 0.75)
  assert.equal(second.result?.accuracy, 0.5)
  assert.equal(second.checkedInput, 'The city wakes slowly.')
})

test('a better check raises the best score', () => {
  const first = applyCheck({ ...EMPTY_DRAFT, input: 'The city' }, outcome(0.4))
  const second = applyCheck({ ...first, input: 'The city wakes slowly.' }, outcome(1))
  assert.equal(second.best, 1)
})
