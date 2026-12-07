import test from 'node:test'
import assert from 'node:assert/strict'
import type { ChatFn } from '../llm'
import type { AsrSegment } from '../asr/types'
import { cleanTranscript } from './clean'

const segments: AsrSegment[] = [
  { id: 'seg-0', index: 0, text: 'the city wakes slowly', start: 0.5, end: 2 },
  { id: 'seg-1', index: 1, text: 'a train hums under the river', start: 2.5, end: 4 },
]

test('keeps ASR timings and maps cleaned text by id', async () => {
  const chat: ChatFn = async function chat<T>(): Promise<T> {
    return {
      title: 'A quiet morning',
      sentences: [
        { id: 'seg-0', en: 'The city wakes slowly.', zh: '城市慢慢醒来。' },
        { id: 'seg-1', en: 'A train hums under the river.', zh: '一列火车在河下低鸣。' },
      ],
    } as T
  }
  const plan = await cleanTranscript(chat, { segments, title: '' })
  assert.equal(plan.title, 'A quiet morning')
  assert.deepEqual(
    plan.sentences.map((sentence) => [sentence.start, sentence.end]),
    [
      [0.5, 2],
      [2.5, 4],
    ],
  )
  assert.equal(plan.sentences[0].en, 'The city wakes slowly.')
  assert.equal(plan.sentences[1].zh, '一列火车在河下低鸣。')
})

test('falls back to ASR text when cleanup replaces the sentence', async () => {
  const chat: ChatFn = async function chat<T>(): Promise<T> {
    return {
      title: '',
      sentences: [{ id: 'seg-0', en: 'Completely different content.', zh: '完全不同。' }],
    } as T
  }
  const plan = await cleanTranscript(chat, { segments: [segments[0]], title: '' })
  assert.equal(plan.sentences[0].en, segments[0].text)
  assert.equal(plan.sentences[0].zh, '完全不同。')
})

test('splits long recordings into model-sized batches', async () => {
  const many: AsrSegment[] = Array.from({ length: 81 }, (_, index) => ({
    id: `seg-${index}`,
    index,
    text: `Sentence number ${index}.`,
    start: index,
    end: index + 0.5,
  }))
  let calls = 0
  const chat: ChatFn = async function chat<T>(): Promise<T> {
    calls += 1
    // A valid but unhelpful batch: every segment falls back to its ASR text.
    return { title: '', sentences: [{ id: 'ignored', en: '', zh: '' }] } as T
  }
  const plan = await cleanTranscript(chat, { segments: many, title: 'Fixed title' })
  assert.equal(calls, 2)
  assert.equal(plan.sentences.length, 81)
  assert.equal(plan.title, 'Fixed title')
})
