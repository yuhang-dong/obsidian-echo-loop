import test from 'node:test'
import assert from 'node:assert/strict'
import type { Lesson } from '../../types'
import { listeningMessages, listeningTarget, parseListeningPlan } from './listening'

const sentences = ['One.', 'Two.', 'Three.', 'Four.', 'Five.', 'Six.'].map((en) => ({
  en,
  zh: '',
  start: 0,
  end: 1,
}))

const lesson: Pick<Lesson, 'title' | 'sentences'> = { title: 'Test', sentences }

const question = {
  prompt: 'What is this part mainly about?',
  options: ['The morning.', 'The evening.', 'The night.'],
  answer: 0,
  explanation: '录音开头说……',
}

test('longer lessons get more cuts, within the six-cut ceiling', () => {
  assert.equal(listeningTarget(0), 1)
  assert.equal(listeningTarget(1), 1)
  assert.equal(listeningTarget(3), 2)
  assert.equal(listeningTarget(24), 6)
  assert.equal(listeningTarget(100), 6)
})

test('the prompt carries every sentence with its index', () => {
  const messages = listeningMessages(lesson, 2)
  assert.equal(messages.length, 2)
  assert.match(messages[0]?.content ?? '', /必须恰好切成 2 段/)
  assert.match(messages[0]?.content ?? '', /prompt 和 options 用英文/)
  assert.match(messages[1]?.content ?? '', /0\. One\./)
  assert.match(messages[1]?.content ?? '', /5\. Six\./)
})

test('a plan with unsorted and overlapping cuts still covers every sentence once', () => {
  const plan = parseListeningPlan(
    {
      segments: [
        { from: 3, to: 5, summary: '后段', question },
        { from: 0, to: 2, summary: '前段', question: { ...question, answer: 1 } },
        { from: 2, to: 3, summary: '重叠', question },
      ],
    },
    6,
  )
  assert.deepEqual(
    plan.segments.map((segment) => [segment.from, segment.to]),
    [
      [0, 2],
      [3, 5],
    ],
  )
  assert.equal(plan.segments[1]?.question.answer, 0)
})

test('gaps and a missing last segment are folded into the surrounding cuts', () => {
  const plan = parseListeningPlan(
    {
      segments: [
        { from: 1, to: 2, summary: '中段', question },
        { from: 4, to: 4, summary: '后段', question },
      ],
    },
    6,
  )
  assert.deepEqual(
    plan.segments.map((segment) => [segment.from, segment.to]),
    [
      [0, 2],
      [3, 5],
    ],
  )
})

test('candidates with a broken question are dropped instead of shown', () => {
  const plan = parseListeningPlan(
    {
      segments: [
        { from: 0, to: 2, summary: '没有题', question: { prompt: 'x', options: ['A'] } },
        { from: 3, to: 5, summary: '有题', question },
      ],
    },
    6,
  )
  assert.deepEqual(plan.segments.map((segment) => [segment.from, segment.to]), [[0, 5]])
})

test('nothing usable is an error rather than an empty plan', () => {
  assert.throws(() => parseListeningPlan({ segments: [] }, 6))
  assert.throws(() => parseListeningPlan('nope', 6))
})
