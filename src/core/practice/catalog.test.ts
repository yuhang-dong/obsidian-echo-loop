import test from 'node:test'
import assert from 'node:assert/strict'
import type { Lesson, Sentence } from '../../types'
import { PRACTICES, practiceDefinition, practiceOptions } from './catalog'

function lesson(sentences: Sentence[]): Lesson {
  return {
    id: 'lesson-1',
    title: 'Test',
    duration: 0,
    createdAt: '2026-12-07T00:00:00.000Z',
    source: 'text',
    sentences,
  }
}

const sentence = (en: string): Sentence => ({ en, zh: '', start: 0, end: 1 })

test('dictation is available as soon as a lesson has sentences', () => {
  const [option] = practiceOptions(lesson([sentence('hello')]))
  assert.equal(option.definition.kind, 'dictation')
  assert.equal(option.blockedReason, null)
})

test('an empty lesson explains why dictation cannot start', () => {
  const [option] = practiceOptions(lesson([]))
  assert.equal(option.blockedReason, '课程还没有句子')
})

test('lookup returns the definition used for routing', () => {
  assert.equal(practiceDefinition('dictation').label, '听写')
})

test('every listed practice resolves through practiceDefinition', () => {
  for (const definition of PRACTICES) {
    assert.equal(practiceDefinition(definition.kind), definition)
  }
})
