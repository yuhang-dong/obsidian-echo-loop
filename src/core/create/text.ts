import type { ChatFn } from '../llm'
import type { Speaker } from '../../types'
import { fallbackTitle } from '../id'
import { MAX_TEXT_CHARS, MAX_TEXT_SENTENCES } from './limits'
import { assignSpeakerVoices, isVoiceId, voiceCatalog } from './voices'
import type { PlannedSentence, TextPlan } from './voices'

interface RawTextPlan {
  title?: unknown
  speakers?: unknown
  sentences?: unknown
}

interface RawSentence {
  en?: unknown
  zh?: unknown
  speaker?: unknown
  voice?: unknown
  ttsText?: unknown
}

const SYSTEM = [
  'You prepare English listening practice from a script for a Chinese learner.',
  '',
  'Detect the speakers: a monologue has one speaker; a dialogue has two or more.',
  'Split the script into short, speakable sentences (one sentence or clause each,',
  'at most 20 words), preserving the original wording and fixing only obvious typos.',
  'en is the display sentence. zh is a faithful Simplified Chinese translation.',
  'ttsText is exactly what Kokoro should speak: expand numbers, abbreviations and',
  'symbols, remove markdown/stage directions, and keep it natural and unambiguous.',
  'Every sentence gets a speaker name and one allowed Kokoro voice id.',
  'Different speakers must use different voices; one speaker keeps one voice.',
  '',
  'If a title is supplied, return it unchanged. Otherwise write a concise English',
  'title (max 60 characters) based on the content.',
  '',
  'Return only JSON:',
  '{"title":"...","speakers":[{"name":"...","voice":"af_heart"}],',
  '"sentences":[{"en":"...","zh":"...","speaker":"...","voice":"af_heart","ttsText":"..."}]}',
].join('\n')

function read(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function addSpeaker(speakers: Speaker[], name: string, voice: string): void {
  if (name === '') return
  const existing = speakers.find((speaker) => speaker.name === name)
  if (existing !== undefined) {
    if (existing.voice === '' && isVoiceId(voice)) existing.voice = voice
    return
  }
  speakers.push({ name, voice: isVoiceId(voice) ? voice : '' })
}

/**
 * Turn the model's plan into a safe TTS plan: valid voices, distinct speakers,
 * non-empty sentences, and a title the review page can show immediately.
 */
export function normalizeTextPlan(
  raw: RawTextPlan,
  options: { title: string; preferred: string; sourceText: string },
): TextPlan {
  const rawSentences = Array.isArray(raw.sentences) ? (raw.sentences as RawSentence[]) : []
  if (rawSentences.length === 0) throw new Error('模型没有生成可练习的句子')
  if (rawSentences.length > MAX_TEXT_SENTENCES) {
    throw new Error(`模型切出了 ${rawSentences.length} 句，超过一节课的上限；请把文稿分成两课`)
  }

  const speakers: Speaker[] = []
  for (const item of Array.isArray(raw.speakers) ? raw.speakers : []) {
    if (typeof item !== 'object' || item === null) continue
    const value = item as Record<string, unknown>
    addSpeaker(speakers, read(value.name, 80), read(value.voice, 80))
  }
  for (const item of rawSentences) {
    addSpeaker(speakers, read(item.speaker, 80), read(item.voice, 80))
  }
  if (speakers.length === 0) speakers.push({ name: 'Narrator', voice: options.preferred })

  const assigned =
    speakers.length === 1
      ? new Map([[speakers[0].name, options.preferred]])
      : assignSpeakerVoices(speakers, options.preferred)

  const sentences: PlannedSentence[] = []
  for (const item of rawSentences) {
    const en = read(item.en, 4000)
    if (en === '') continue
    const speaker = read(item.speaker, 80) || speakers[0].name
    const voice = assigned.get(speaker) ?? options.preferred
    sentences.push({
      en,
      zh: read(item.zh, 4000),
      speaker,
      voice,
      ttsText: read(item.ttsText, 2000) || en,
    })
  }
  if (sentences.length === 0) throw new Error('模型没有生成可练习的句子')

  return {
    title: options.title.trim() || read(raw.title, 80) || fallbackTitle(options.sourceText),
    speakers: [...assigned.entries()].map(([name, voice]) => ({ name, voice })),
    sentences,
  }
}

export async function planTextLesson(
  chat: ChatFn,
  input: { text: string; title: string; preferred: string },
): Promise<TextPlan> {
  const text = input.text.trim()
  if (text === '') throw new Error('没有文稿')
  if (text.length > MAX_TEXT_CHARS) {
    throw new Error(`文稿超过 ${MAX_TEXT_CHARS} 字符，请先把文稿分成两课`)
  }

  const prompt = [
    input.title.trim() === '' ? 'Title: (generate one)' : `Title: ${input.title.trim()}`,
    'Allowed English voices:',
    JSON.stringify(voiceCatalog()),
    'Script:',
    text,
  ].join('\n')

  const raw = await chat<RawTextPlan>(
    [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: prompt },
    ],
    { maxTokens: 8000 },
  )
  return normalizeTextPlan(raw, {
    title: input.title,
    preferred: input.preferred,
    sourceText: text,
  })
}
