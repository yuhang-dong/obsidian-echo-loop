import test from 'node:test'
import assert from 'node:assert/strict'
import type { Lesson } from '../../types'
import type { DraftLesson } from '../create/types'
import { saveDraft } from './saveDraft'
import type { LessonStore } from './saveDraft'

const sentences = [{ en: 'The city wakes slowly.', zh: '城市慢慢醒来。', start: 0, end: 2 }]

const existing: Lesson = {
  id: '2026-12-07-quiet-city-abcd',
  title: 'The Quiet City',
  audio: 'EnglishLearning/media/2026-12-07-quiet-city-abcd.mp3',
  duration: 12,
  createdAt: '2026-12-07T00:00:00.000Z',
  source: 'mixed',
  sentences,
}

function draft(overrides: Partial<DraftLesson> = {}): DraftLesson {
  return {
    title: 'The Quiet City',
    source: 'mixed',
    duration: 12,
    sentences,
    speakers: [],
    audio: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/mpeg' }),
    audioExt: 'mp3',
    generated: false,
    waveform: { peaks: Float32Array.from([0.5]), binsPerSecond: 100 },
    ...overrides,
  }
}

function fakeStore(failSave = false) {
  const media: string[] = []
  const saved: Lesson[] = []
  const deleted: string[] = []
  const store: LessonStore = {
    async saveMedia(id, extension, _data, variant) {
      const path = `EnglishLearning/media/${id}${variant === undefined ? '' : `-${variant}`}.${extension}`
      media.push(path)
      return path
    },
    async saveLesson(lesson) {
      if (failSave) throw new Error('disk full')
      saved.push(lesson)
    },
    async deleteMedia(path) {
      deleted.push(path)
    },
  }
  return { store, media, saved, deleted }
}

test('creating a lesson writes one media file and remembers it', async () => {
  const fake = fakeStore()
  const lesson = await saveDraft({
    store: fake.store,
    draft: draft(),
    title: 'The Quiet City',
    sentences,
  })

  assert.equal(fake.media.length, 1)
  assert.equal(lesson.audio, fake.media[0])
  assert.match(lesson.id, /^\d{4}-\d{2}-\d{2}-the-quiet-city-[a-z0-9]+$/)
  assert.equal(fake.deleted.length, 0)
})

test('editing content keeps the id, creation date and audio path', async () => {
  const fake = fakeStore()
  const lesson = await saveDraft({
    store: fake.store,
    draft: draft({ audioUnchanged: true }),
    title: 'Renamed lesson',
    sentences,
    existing,
  })

  assert.equal(fake.media.length, 0, 'content edits must not rewrite the recording')
  assert.equal(lesson.id, existing.id)
  assert.equal(lesson.createdAt, existing.createdAt)
  assert.equal(lesson.audio, existing.audio)
  assert.equal(lesson.title, 'Renamed lesson')
})

test('regenerating writes a new media path and then removes the old file', async () => {
  const fake = fakeStore()
  const lesson = await saveDraft({
    store: fake.store,
    draft: draft({ audioExt: 'wav' }),
    title: 'The Quiet City',
    sentences,
    existing,
  })

  assert.equal(fake.media.length, 1)
  assert.notEqual(lesson.audio, existing.audio)
  assert.equal(fake.deleted[0], existing.audio)
  assert.equal(lesson.createdAt, existing.createdAt)
})

test('a failed save removes the new media and leaves the old lesson alone', async () => {
  const fake = fakeStore(true)
  await assert.rejects(
    saveDraft({
      store: fake.store,
      draft: draft(),
      title: 'The Quiet City',
      sentences,
      existing,
    }),
    /disk full/,
  )

  assert.equal(fake.saved.length, 0)
  assert.deepEqual(fake.deleted, [fake.media[0]])
  assert.notEqual(fake.media[0], existing.audio)
})
