import type { Lesson, Sentence } from '../../types'
import type { Store } from '../../platform/store'
import { createLessonId } from '../../core/id'
import type { DraftLesson } from '../create/types'
import { isTimeValid } from './timeValid'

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

export async function saveDraft(input: {
  store: Store
  draft: DraftLesson
  title: string
  sentences: Sentence[]
}): Promise<Lesson> {
  const title = input.title.trim() || input.draft.title
  const id = createLessonId(title)
  const mediaPath = await input.store.saveMedia(
    id,
    input.draft.audioExt,
    await input.draft.audio.arrayBuffer(),
  )
  const lesson: Lesson = {
    id,
    title,
    audio: mediaPath,
    duration: input.draft.duration,
    createdAt: new Date().toISOString(),
    source: input.draft.source,
    sentences: input.sentences,
    ...(input.draft.speakers.length > 0 ? { speakers: input.draft.speakers } : {}),
  }
  try {
    await input.store.saveLesson(lesson)
  } catch (failure) {
    await input.store.deleteMedia(mediaPath)
    throw failure
  }
  return lesson
}
