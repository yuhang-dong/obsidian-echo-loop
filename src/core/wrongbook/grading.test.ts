import test from 'node:test'
import assert from 'node:assert/strict'
import { gradeQuestion, initialAnswer, normalizeAnswer, questionAnswers } from './grading'
import type { WrongQuestion } from './questionTypes'

const choice: WrongQuestion = {
  kind: 'choice',
  prompt: '选一个',
  stem: '',
  explanation: '',
  focus: '',
  options: ['wake', 'wakes'],
  answer: 1,
  audioText: '',
}
const fill: WrongQuestion = {
  kind: 'fill',
  prompt: '填空',
  stem: 'There are lots of apps ___.',
  explanation: '',
  focus: 'for that',
  answers: ['for that', 'For that'],
}
const translate: WrongQuestion = {
  kind: 'translate',
  prompt: '翻译',
  stem: '这些方面有很多应用。',
  explanation: '',
  focus: 'for that',
  reference: 'There are lots of apps for that.',
  mustUse: ['for that'],
  answers: [],
}
const correct: WrongQuestion = {
  kind: 'correct',
  prompt: '改错',
  stem: 'There are lots of apps about these aspects.',
  explanation: '',
  focus: 'for that',
  answers: ['There are lots of apps for that.'],
}
const dictation: WrongQuestion = {
  kind: 'dictation',
  prompt: '听写',
  stem: '',
  explanation: '',
  focus: 'for that',
  audioText: 'There are lots of apps for that.',
  answers: ['There are lots of apps for that.'],
}

test('normalizeAnswer ignores case, punctuation, curly quotes and extra spaces', () => {
  assert.equal(normalizeAnswer("  There’re   LOTS of apps, for that! "), 'therere lots of apps for that')
  assert.equal(normalizeAnswer("don't"), 'dont')
})

test('choice questions grade by the selected index', () => {
  assert.equal(gradeQuestion(choice, { selected: 1, text: '' }), true)
  assert.equal(gradeQuestion(choice, { selected: 0, text: '' }), false)
  assert.equal(gradeQuestion(choice, { selected: null, text: 'wakes' }), false)
})

test('fill and correct accept any listed answer and reject others', () => {
  assert.equal(gradeQuestion(fill, { selected: null, text: 'for that' }), true)
  assert.equal(gradeQuestion(fill, { selected: null, text: 'FOR THAT.' }), true)
  assert.equal(gradeQuestion(fill, { selected: null, text: 'about this' }), false)
  assert.equal(gradeQuestion(fill, { selected: null, text: '   ' }), false)
  assert.equal(
    gradeQuestion(correct, { selected: null, text: 'there are lots of apps for that' }),
    true,
  )
})

test('questionAnswers prefers the reference for translate', () => {
  assert.deepEqual(questionAnswers(translate), ['There are lots of apps for that.'])
})

test('dictation accepts the normalized sentence', () => {
  assert.equal(
    gradeQuestion(dictation, { selected: null, text: 'there are lots of apps for that' }),
    true,
  )
  assert.equal(gradeQuestion(dictation, { selected: null, text: 'there are apps for that' }), false)
})

test('questionAnswers shows the lettered option, reference or accepted text', () => {
  assert.deepEqual(questionAnswers(choice), ['B. wakes'])
  assert.deepEqual(questionAnswers(fill), ['for that', 'For that'])
  assert.deepEqual(questionAnswers(translate), ['There are lots of apps for that.'])
  assert.deepEqual(questionAnswers(correct), ['There are lots of apps for that.'])
})


test('a correction question starts with its wrong sentence; other kinds start empty', () => {
  assert.equal(
    initialAnswer({
      kind: 'correct',
      prompt: '改错',
      stem: 'He walk to school.',
      explanation: '',
      focus: 'walks',
      answers: ['He walks to school.'],
    }),
    'He walk to school.',
  )
  assert.equal(
    initialAnswer({
      kind: 'fill',
      prompt: '填空',
      stem: 'He ___ to school.',
      explanation: '',
      focus: 'walks',
      answers: ['walks'],
    }),
    '',
  )
})
