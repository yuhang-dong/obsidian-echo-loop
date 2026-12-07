import type { Lesson, Sentence } from '../../types'
import { createLessonId } from '../../core/id'
import type { DraftLesson } from '../create/types'
import { isTimeValid } from './timeValid'

/** The storage surface saving needs; `Store` satisfies it structurally. */
export interface LessonStore {
  saveMedia(id: string, extension: string, data: ArrayBuffer, variant?: string): Promise<string>
  saveLesson(lesson: Lesson): Promise<void>
  deleteMedia(path: string): Promise<void>
}

export interface CleanedSentences {
  sentences: Sentence[]
  error: string | null
}

/** Trim review edits and reject empty or unplayable rows before writing. */
export function cleanSentences(sentences: Sentence[], duration: number): CleanedSentences {
  const cleaned = sentences.map((sentence) => ({
    ...sentence,
    en: sentence.en.trim(),
    zh: sentence.zh.trim(),
  }))
  const empty = cleaned.findIndex((sentence) => sentence.en === '')
  if (empty !== -1) return { sentences: cleaned, error: `第 ${empty + 1} 句的英文不能为空` }

  const invalid = cleaned.findIndex((sentence) => !isTimeValid(sentence, duration))
  if (invalid !== -1) {
    return {
      sentences: cleaned,
      error: `第 ${invalid + 1} 句的时间戳无效：终点需要大于起点，且不超过音频时长`,
    }
  }
  return { sentences: cleaned, error: null }
}

/**
 * Write a draft as a new lesson, or replace an existing one. An edit keeps the
 * id and creation date; a new audio file gets a variant path and the old file
 * is only deleted after the lesson JSON points at the replacement.
 */
export async function saveDraft(input: {
  store: LessonStore
  draft: DraftLesson
  title: string
  sentences: Sentence[]
  existing?: Lesson
}): Promise<Lesson> {
  const title = input.title.trim() || input.draft.title
  const existing = input.existing
  const id = existing?.id ?? createLessonId(title)

  let mediaPath = existing?.audio
  if (!input.draft.audioUnchanged || mediaPath === undefined) {
    const variant = existing === undefined ? undefined : Date.now().toString(36)
    mediaPath = await input.store.saveMedia(
      id,
      input.draft.audioExt,
      await input.draft.audio.arrayBuffer(),
      variant,
    )
  }

  const lesson: Lesson = {
    id,
    title,
    ...(mediaPath !== undefined ? { audio: mediaPath } : {}),
    duration: input.draft.duration,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
    source: input.draft.source,
    sentences: input.sentences,
    ...(input.draft.speakers.length > 0 ? { speakers: input.draft.speakers } : {}),
  }

  try {
    await input.store.saveLesson(lesson)
  } catch (failure) {
    if (mediaPath !== undefined && mediaPath !== existing?.audio) {
      await input.store.deleteMedia(mediaPath).catch(() => undefined)
    }
    throw failure
  }

  if (existing?.audio !== undefined && existing.audio !== mediaPath) {
    await input.store.deleteMedia(existing.audio).catch(() => undefined)
  }
  return lesson
}
