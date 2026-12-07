import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeTextPlan } from './text'

const base = {
  title: '',
  preferred: 'af_heart',
  sourceText: 'Hi. Hello.',
}

test('gives different speakers different voices', () => {
  const plan = normalizeTextPlan(
    {
      title: '',
      speakers: [
        { name: 'Ann', voice: 'af_heart' },
        { name: 'Bob', voice: 'af_heart' },
      ],
      sentences: [
        { en: 'Hi.', zh: '你好。', speaker: 'Ann', voice: 'af_heart', ttsText: 'Hi.' },
        { en: 'Hello.', zh: '你好。', speaker: 'Bob', voice: 'af_heart', ttsText: 'Hello.' },
      ],
    },
    base,
  )
  assert.equal(plan.sentences.length, 2)
  assert.equal(new Set(plan.sentences.map((sentence) => sentence.voice)).size, 2)
})

test('uses the configured voice for a single speaker', () => {
  const plan = normalizeTextPlan(
    {
      title: 'Greeting',
      speakers: [{ name: 'Narrator', voice: 'am_adam' }],
      sentences: [{ en: 'Hi.', zh: '你好。', speaker: 'Narrator', voice: 'am_adam', ttsText: 'Hi.' }],
    },
    base,
  )
  assert.equal(plan.sentences[0].voice, 'af_heart')
  assert.equal(plan.title, 'Greeting')
})

test('prefers an explicit title and falls back to the first sentence', () => {
  const plan = normalizeTextPlan(
    {
      title: 'Model title',
      sentences: [{ en: 'Hi.', zh: '你好。', ttsText: 'Hi.' }],
    },
    { ...base, title: 'User title' },
  )
  assert.equal(plan.title, 'User title')
  assert.equal(plan.sentences[0].voice, 'af_heart')
})
