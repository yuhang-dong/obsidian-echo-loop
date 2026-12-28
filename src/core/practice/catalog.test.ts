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


function withAudio(sentences: Sentence[]): Lesson {
  return {
    ...lesson(sentences),
    audio: 'EnglishLearning/media/lesson-1.mp3',
    duration: 3,
  }
}

test('the new model modes are untracked one-off sessions', () => {
  const kinds = new Map(PRACTICES.map((item) => [item.kind, item.tracksProgress]))
  assert.equal(kinds.get('dictation'), true)
  assert.equal(kinds.get('translate'), true)
  assert.equal(kinds.get('prelearn'), false)
  assert.equal(kinds.get('listen'), false)
  assert.equal(kinds.get('discuss'), false)
})

test('listening needs an audio range for every sentence', () => {
  const options = practiceOptions(
    withAudio([
      { en: 'one', zh: '', start: 0, end: 1 },
      { en: 'two', zh: '', start: 1, end: 3 },
    ]),
  )
  assert.equal(options.find((item) => item.definition.kind === 'listen')?.blockedReason, null)

  const noAudio = practiceOptions(lesson([sentence('hello')]))
  assert.equal(noAudio.find((item) => item.definition.kind === 'listen')?.blockedReason, '需要整课音频')

  const missingRange = practiceOptions(withAudio([{ en: 'one', zh: '', start: 2, end: 2 }]))
  assert.equal(
    missingRange.find((item) => item.definition.kind === 'listen')?.blockedReason,
    '需要每句都有音频时间',
  )
})

test('prelearn and discuss are available for any lesson with sentences', () => {
  const options = practiceOptions(lesson([sentence('hello')]))
  for (const kind of ['prelearn', 'discuss'] as const) {
    assert.equal(options.find((item) => item.definition.kind === kind)?.blockedReason, null)
  }
})
