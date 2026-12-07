import type { ChatFn } from '../llm'
import type { Sentence } from '../../types'
import type { AsrSegment } from '../asr/types'
import { fallbackTitle } from '../id'
import { MAX_ASR_SEGMENTS, MAX_TEXT_SENTENCES } from './limits'
import { alignByTokens, fillMissingTimings, similarity, tokenize } from './tokenAlign'
import { alignSentencesToWords } from './wordAlign'
import type { Timing } from './tokenAlign'

interface RawAlignPlan {
  title?: unknown
  sentences?: unknown
}

interface RawSentence {
  index?: unknown
  zh?: unknown
  asrIds?: unknown
}

const SYSTEM = [
  'You align an authoritative English script to timestamped ASR segments.',
  '',
  'The script is the source of truth for wording. The ASR segments are only a',
  'timestamp source and may contain recognition errors.',
  'For each script sentence, in order, choose the one or more consecutive ASR',
  'segments that cover it. Never reorder sentences. A segment may belong to at',
  'most one script sentence. If a sentence is not in the audio, return [].',
  'Translate each script sentence into faithful Simplified Chinese.',
  'Do not rewrite the script; you only return its index, translation, and ids.',
  '',
  'If a title is supplied, return it unchanged. Otherwise write a concise English',
  'title (max 60 characters) based on the script.',
  '',
  'Return only JSON:',
  '{"title":"...","sentences":[{"index":0,"zh":"...","asrIds":["seg-2","seg-3"]}]}',
].join('\n')

function read(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

export interface AlignPlan {
  title: string
  sentences: Sentence[]
}

export async function alignTranscript(
  chat: ChatFn,
  input: {
    docSentences: string[]
    segments: AsrSegment[]
    duration: number
    title: string
  },
): Promise<AlignPlan> {
  const docs = input.docSentences.map((sentence) => sentence.trim()).filter((sentence) => sentence !== '')
  if (docs.length === 0) throw new Error('文稿里没有可练习的句子')
  if (docs.length > MAX_TEXT_SENTENCES) {
    throw new Error(`文稿有 ${docs.length} 句，超过一节课的上限；请把文稿分成两课`)
  }
  if (input.segments.length === 0) throw new Error('这段音频里没有识别到语音')
  if (input.segments.length > MAX_ASR_SEGMENTS) {
    throw new Error(`识别出 ${input.segments.length} 段，超过一节课的上限；请把音频分成两段`)
  }

  const prompt = [
    input.title.trim() === '' ? 'Title: (generate one)' : `Title: ${input.title.trim()}`,
    'Script sentences:',
    JSON.stringify(docs.map((en, index) => ({ index, en }))),
    'ASR segments:',
    JSON.stringify(
      input.segments.map((segment) => ({
        id: segment.id,
        text: segment.text,
        start: Number(segment.start.toFixed(2)),
        end: Number(segment.end.toFixed(2)),
      })),
    ),
  ].join('\n')

  const raw = await chat<RawAlignPlan>(
    [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: prompt },
    ],
    { maxTokens: 8000 },
  )

  const items = Array.isArray(raw.sentences) ? (raw.sentences as RawSentence[]) : []
  if (items.length === 0) throw new Error('模型没有返回对齐结果')
  const byIndex = new Map<number, RawSentence>()
  for (const item of items) {
    const index = typeof item.index === 'number' ? item.index : Number(item.index)
    if (Number.isInteger(index) && index >= 0 && !byIndex.has(index)) byIndex.set(index, item)
  }
  const segmentById = new Map(input.segments.map((segment) => [segment.id, segment]))

  const zhs: string[] = []
  const timings: Array<Timing | null> = []
  // Deterministic reference for every sentence. Word timestamps are preferred
  // because a grouped segment can contain the next sentence's first word.
  const words = input.segments.flatMap((segment) => segment.words ?? [])
  const wordTimings = words.length > 0 ? alignSentencesToWords(docs, words) : null
  const segmentTimings = alignByTokens(docs, input.segments)
  const tokenTimings = wordTimings ?? segmentTimings
  let lastSegmentIndex = -1

  for (let index = 0; index < docs.length; index += 1) {
    const item = byIndex.get(index)
    zhs.push(read(item?.zh, 4000))

    const ids = Array.isArray(item?.asrIds) ? item.asrIds : []
    const chosen: AsrSegment[] = []
    for (const value of ids) {
      if (typeof value !== 'string') continue
      const segment = segmentById.get(value)
      if (segment === undefined) continue
      if (segment.index <= lastSegmentIndex) continue
      if (chosen.some((existing) => existing.id === segment.id)) continue
      chosen.push(segment)
    }
    chosen.sort((left, right) => left.index - right.index)

    const text = chosen.map((segment) => segment.text).join(' ')
    const consecutive = chosen.every(
      (segment, offset) => offset === 0 || segment.index === chosen[offset - 1].index + 1,
    )
    const accepted =
      chosen.length > 0 &&
      chosen.length <= 3 &&
      consecutive &&
      similarity(tokenize(docs[index]), tokenize(text)) >= 0.12
    if (!accepted) {
      timings.push(null)
      continue
    }
    lastSegmentIndex = chosen[chosen.length - 1].index
    timings.push({ start: chosen[0].start, end: chosen[chosen.length - 1].end })
  }

  const merged = timings.map((timing, index) => {
    const reference = tokenTimings[index]
    if (wordTimings !== null) return reference ?? segmentTimings[index] ?? timing
    if (timing === null) return reference
    if (reference === null) return timing
    const drifted =
      Math.abs(timing.start - reference.start) > 1.5 ||
      Math.abs(timing.end - reference.end) > 1.5
    return drifted ? reference : timing
  })
  const filled = fillMissingTimings(merged, input.duration)

  return {
    title:
      input.title.trim() ||
      read(raw.title, 80) ||
      fallbackTitle(docs.join(' ')),
    sentences: docs.map((en, index) => ({
      en,
      zh: zhs[index] ?? '',
      start: filled[index].start,
      end: filled[index].end,
    })),
  }
}
