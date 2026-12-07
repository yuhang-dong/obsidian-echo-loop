import type { Config, Lesson, Sentence } from '../types'
import { chatJson } from './llm'
import { naiveSplit } from './split'

export interface CreateInput {
  title: string
  text: string
  /** Vault-relative audio path when the lesson has one. */
  audio?: string
  duration?: number
  source: 'text' | 'audio'
}

interface SplitResult {
  sentences?: Array<{ en?: string; zh?: string }>
}

const SYSTEM = [
  'You prepare English listening practice material.',
  'Split the transcript into short practice sentences: one sentence or clause each,',
  'at most 20 words, preserving the original wording and fixing obvious transcription slips.',
  'Translate every sentence into natural Simplified Chinese.',
  'Return only JSON: {"sentences":[{"en":"...","zh":"..."}]}',
].join(' ')

export async function createLesson(
  apiKey: string,
  config: Config,
  input: CreateInput,
): Promise<Lesson> {
  let sentences: Sentence[]

  if (apiKey.trim() === '') {
    sentences = naiveSplit(input.text)
  } else {
    const result = await chatJson<SplitResult>(apiKey, config, [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: input.text.slice(0, 20000) },
    ])
    sentences = (result.sentences ?? [])
      .map((item) => ({
        en: (item.en ?? '').trim(),
        zh: (item.zh ?? '').trim(),
        start: 0,
        end: 0,
      }))
      .filter((item) => item.en !== '')
    if (sentences.length === 0) sentences = naiveSplit(input.text)
  }

  if (sentences.length === 0) throw new Error('这段文本里没有可练习的句子')

  const now = new Date()
  const id = `${now.toISOString().slice(0, 10)}-${slug(input.title)}`
  return {
    id,
    title: input.title.trim() === '' ? 'Untitled lesson' : input.title.trim(),
    audio: input.audio,
    duration: input.duration ?? 0,
    createdAt: now.toISOString(),
    source: input.source,
    sentences,
  }
}

function slug(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return base === '' ? String(Date.now()) : base
}

export function timecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00'
  const total = Math.floor(seconds)
  const mm = String(Math.floor(total / 60)).padStart(2, '0')
  const ss = String(total % 60).padStart(2, '0')
  return `${mm}:${ss}`
}
