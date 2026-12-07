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

test('does not let the model stretch a sentence past the token alignment', async () => {
  const chat: ChatFn = async function chat<T>(): Promise<T> {
    return {
      title: 'River morning',
      sentences: [
        { index: 0, zh: '城市慢慢醒来。', asrIds: ['seg-0', 'seg-1', 'seg-2'] },
        { index: 1, zh: '一列火车在河下低鸣。', asrIds: [] },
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
    plan.sentences.map((sentence) => [sentence.start, sentence.end]),
    [
      [0.5, 2],
      [2.5, 4.5],
    ],
  )
})

test('does not shift later sentences when the model skips an index', async () => {
  const chat: ChatFn = async function chat<T>(): Promise<T> {
    return {
      title: '',
      sentences: [
        // index 0 is missing; the old positional fallback would move every
        // later item one sentence ahead.
        { index: 1, zh: '一列火车在河下低鸣。', asrIds: ['seg-1', 'seg-2'] },
      ],
    } as T
  }
  const plan = await alignTranscript(chat, {
    docSentences: docs,
    segments,
    duration: 5,
    title: '',
  })
  assert.equal(plan.sentences[0].zh, '')
  assert.deepEqual([plan.sentences[0].start, plan.sentences[0].end], [0.5, 2])
  assert.equal(plan.sentences[1].zh, '一列火车在河下低鸣。')
  assert.deepEqual([plan.sentences[1].start, plan.sentences[1].end], [2.5, 4.5])
})

test('splits a grouped segment at the script boundary using word timestamps', async () => {
  const words = [
    { text: 'The', start: 0.5, end: 0.6 },
    { text: 'city', start: 0.7, end: 1.0 },
    { text: 'wakes', start: 1.1, end: 1.5 },
    { text: 'slowly.', start: 1.6, end: 2.0 },
    { text: 'Not', start: 2.1, end: 2.3 },
    { text: 'too', start: 2.4, end: 2.6 },
    { text: 'bad.', start: 2.7, end: 3.0 },
  ]
  const grouped: AsrSegment[] = [
    {
      id: 'seg-0',
      index: 0,
      text: 'The city wakes slowly. Not',
      start: 0.5,
      end: 2.3,
      words: words.slice(0, 5),
    },
    {
      id: 'seg-1',
      index: 1,
      text: 'too bad.',
      start: 2.4,
      end: 3.0,
      words: words.slice(5),
    },
  ]
  const chat: ChatFn = async function chat<T>(): Promise<T> {
    return {
      title: '',
      sentences: [
        { index: 0, zh: '城市慢慢醒来。', asrIds: ['seg-0'] },
        { index: 1, zh: '还不错。', asrIds: ['seg-1'] },
      ],
    } as T
  }
  const plan = await alignTranscript(chat, {
    docSentences: ['The city wakes slowly.', 'Not too bad.'],
    segments: grouped,
    duration: 4,
    title: '',
  })
  assert.deepEqual(
    plan.sentences.map((sentence) => [
      Number(sentence.start.toFixed(2)),
      Number(sentence.end.toFixed(2)),
    ]),
    [
      [0.46, 2.07],
      [2.06, 3.07],
    ],
  )
})
