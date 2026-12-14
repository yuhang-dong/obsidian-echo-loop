import test from 'node:test'
import assert from 'node:assert/strict'
import { questionMessages, parseQuestions } from './questions'

const choice = {
  kind: 'choice',
  prompt: '选出正确的英文',
  stem: '城市慢慢醒来。',
  options: ['The city wake slowly.', 'The city wakes slowly.', 'The city woke slowly.'],
  answer: 1,
  explanation: 'the city 是第三人称单数，动词加 -s。',
}
const listening = {
  kind: 'listening',
  prompt: '听录音，选出你听到的英文',
  audioText: 'The city wakes slowly.',
  options: ['The city wake slowly.', 'The city wakes slowly.'],
  answer: 1,
  explanation: '听到的是 wakes。',
}

test('asks one JSON-mode request for the requested batch size and card body', () => {
  const messages = questionMessages('**中译英**\n城市慢慢醒来。', 3)
  assert.equal(messages.length, 2)
  assert.equal(messages[0]?.role, 'system')
  assert.match(messages[0]?.content ?? '', /恰好 3 道题/)
  assert.equal(messages[1]?.role, 'user')
  assert.match(messages[1]?.content ?? '', /\*\*中译英\*\*/)
})

test('parses choice and listening questions from a batch', () => {
  const questions = parseQuestions({ questions: [choice, listening] })
  assert.equal(questions.length, 2)
  assert.equal(questions[0]?.kind, 'choice')
  assert.equal(questions[0]?.answer, 1)
  assert.equal(questions[1]?.kind, 'listening')
  assert.equal(questions[1]?.audioText, 'The city wakes slowly.')
})

test('accepts a bare array and letter answers', () => {
  const questions = parseQuestions([{ ...choice, answer: 'B' }])
  assert.equal(questions[0]?.answer, 1)
  assert.equal(parseQuestions([{ ...choice, answer: 'b.' }])[0]?.answer, 1)
})

test('drops broken questions instead of failing the batch', () => {
  const questions = parseQuestions({
    questions: [
      { ...choice, options: ['only one'], answer: 0 },
      { ...choice, answer: 9 },
      { ...choice, kind: 'essay' },
      choice,
    ],
  })
  assert.equal(questions.length, 1)
  assert.equal(questions[0]?.kind, 'choice')
})

test('listening without audioText falls back to its correct option', () => {
  const { audioText, ...withoutAudio } = listening
  const questions = parseQuestions([withoutAudio])
  assert.equal(questions[0]?.audioText, 'The city wakes slowly.')
})

test('fills missing prompt and stem defaults without losing the question', () => {
  const questions = parseQuestions([{ ...choice, prompt: '', stem: undefined }])
  assert.equal(questions[0]?.prompt, '选出正确答案')
  assert.equal(questions[0]?.stem, '')
})

test('keeps at most one batch of three questions', () => {
  const questions = parseQuestions({ questions: [choice, choice, choice, choice] })
  assert.equal(questions.length, 3)
})

test('throws when there is no usable question', () => {
  assert.throws(() => parseQuestions({ nope: true }))
  assert.throws(() => parseQuestions([{ kind: 'choice' }]))
})
