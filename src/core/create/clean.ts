import type { ChatFn } from '../llm'
import type { Sentence } from '../../types'
import type { AsrSegment } from '../asr/types'
import { fallbackTitle } from '../id'
import { MAX_ASR_SEGMENTS } from './limits'
import { similarity, tokenize } from './tokenAlign'

const BATCH = 80

interface RawCleanPlan {
  title?: unknown
  sentences?: unknown
}

interface RawSentence {
  id?: unknown
  en?: unknown
  zh?: unknown
}

const SYSTEM = [
  'You clean automatic speech recognition output for English listening practice.',
  '',
  'You receive timestamped ASR segments. Return exactly one sentence per input',
  'segment, in the same order and with the same id.',
  'Fix punctuation, capitalization, and obvious recognition errors. Do not merge,',
  'split, reorder, summarize, or invent content.',
  'en is the corrected English sentence. zh is a faithful Simplified Chinese translation.',
  'If a title is supplied, return it unchanged. Otherwise write a concise English',
  'title (max 60 characters) based on the content.',
  '',
  'Return only JSON:',
  '{"title":"...","sentences":[{"id":"seg-0","en":"...","zh":"..."}]}',
].join('\n')

function read(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

export interface CleanPlan {
  title: string
  sentences: Sentence[]
}

export async function cleanTranscript(
  chat: ChatFn,
  input: { segments: AsrSegment[]; title: string },
): Promise<CleanPlan> {
  if (input.segments.length === 0) throw new Error('这段音频里没有识别到语音')
  if (input.segments.length > MAX_ASR_SEGMENTS) {
    throw new Error(`识别出 ${input.segments.length} 句，超过一节课的上限；请把音频分成两段`)
  }

  const sentences: Sentence[] = []
  let generatedTitle = ''

  // Batch the cleanup so a long recording cannot exceed the model's output
  // budget. Each batch keeps its own id map and falls back by position.
  for (let start = 0; start < input.segments.length; start += BATCH) {
    const batch = input.segments.slice(start, start + BATCH)
    const payload = batch.map((segment) => ({
      id: segment.id,
      text: segment.text,
      start: Number(segment.start.toFixed(2)),
      end: Number(segment.end.toFixed(2)),
    }))
    const prompt = [
      input.title.trim() === '' ? 'Title: (generate one)' : `Title: ${input.title.trim()}`,
      'ASR segments:',
      JSON.stringify(payload),
    ].join('\n')

    const raw = await chat<RawCleanPlan>(
      [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: prompt },
      ],
      { maxTokens: 8000 },
    )
    if (generatedTitle === '') generatedTitle = read(raw.title, 80)

    const items = Array.isArray(raw.sentences) ? (raw.sentences as RawSentence[]) : []
    if (items.length === 0) throw new Error('模型没有返回整理后的句子')
    const byId = new Map<string, RawSentence>()
    for (const item of items) {
      const id = read(item.id, 120)
      if (id !== '' && !byId.has(id)) byId.set(id, item)
    }

    batch.forEach((segment, index) => {
      const item = byId.get(segment.id) ?? items[index]
      const cleaned = read(item?.en, 4000) || segment.text
      // A cleanup pass may fix words but must not replace the recording with a
      // different sentence; fall back to the ASR text when it drifts too far.
      const en =
        similarity(tokenize(cleaned), tokenize(segment.text)) >= 0.15 ? cleaned : segment.text
      sentences.push({
        en,
        zh: read(item?.zh, 4000),
        start: segment.start,
        end: segment.end,
      })
    })
  }

  return {
    title:
      input.title.trim() ||
      generatedTitle ||
      fallbackTitle(sentences.map((sentence) => sentence.en).join(' ')),
    sentences,
  }
}
