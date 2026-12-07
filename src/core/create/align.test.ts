import test from 'node:test'
import assert from 'node:assert/strict'
import type { ChatFn } from '../llm'
import type { AsrSegment } from '../asr/types'
import { alignTranscript } from './align'

const segments: AsrSegment[] = [
  { id: 'seg-0', index: 0, text: 'The city wakes slowly.', start: 0.5, end: 2 },
  { id: 'seg-1', index: 1, text: 'A train hums', start: 2.5, end: 3.2 },
  { id: 'seg-2', index: 2, text: 'under the river.', start: 3.3, end: 4.5 },
]
const docs = ['The city wakes slowly.', 'A train hums under the river.']

test('keeps the script text and derives timings from ASR ids', async () => {
  const chat: ChatFn = async function chat<T>(): Promise<T> {
    return {
      title: 'River morning',
      sentences: [
        { index: 0, zh: '城市慢慢醒来。', asrIds: ['seg-0'], en: 'HACKED' },
        { index: 1, zh: '一列火车在河下低鸣。', asrIds: ['seg-1', 'seg-2'], en: 'HACKED' },
      ],
    } as T
  }
  const plan = await alignTranscript(chat, {
    docSentences: docs,
    segments,
    duration: 5,
    title: '',
  })
  assert.deepEqual(
    plan.sentences.map((sentence) => sentence.en),
    docs,
  )
  assert.deepEqual(
    plan.sentences.map((sentence) => [sentence.start, sentence.end]),
    [
      [0.5, 2],
      [2.5, 4.5],
    ],
  )
  assert.equal(plan.title, 'River morning')
})

test('falls back to token alignment when the model returns no ids', async () => {
  const chat: ChatFn = async function chat<T>(): Promise<T> {
    return {
      title: '',
      sentences: docs.map((_, index) => ({ index, zh: '', asrIds: [] })),
    } as T
  }
  const plan = await alignTranscript(chat, {
    docSentences: docs,
    segments,
    duration: 5,
    title: '',
  })
  assert.equal(plan.sentences.length, 2)
  assert.ok(plan.sentences[0].end > plan.sentences[0].start)
  assert.ok(plan.sentences[1].end > plan.sentences[1].start)
  assert.ok(plan.sentences[0].start >= 0)
  assert.ok(plan.sentences[1].end <= 5)
})

test('fills a script sentence that has no matching audio', async () => {
  const chat: ChatFn = async function chat<T>(): Promise<T> {
    return {
      title: '',
      sentences: [
        { index: 0, zh: '城市慢慢醒来。', asrIds: ['seg-0'] },
        { index: 1, zh: '这一句录音里没有。', asrIds: [] },
        { index: 2, zh: '一列火车在河下低鸣。', asrIds: ['seg-1', 'seg-2'] },
      ],
    } as T
  }
  const plan = await alignTranscript(chat, {
    docSentences: [docs[0], 'This line is not in the recording.', docs[1]],
    segments,
    duration: 5,
    title: '',
  })
  assert.equal(plan.sentences[1].zh, '这一句录音里没有。')
  assert.ok(plan.sentences[1].end > plan.sentences[1].start)
  assert.ok(plan.sentences[0].end <= plan.sentences[2].start)
})
