import type { Speaker } from '../../types'
import { DEFAULT_TTS_VOICE, TTS_VOICES } from '../models/catalog'

export interface PlannedSentence {
  en: string
  zh: string
  speaker: string
  voice: string
  ttsText: string
}

export interface TextPlan {
  title: string
  speakers: Speaker[]
  sentences: PlannedSentence[]
}

/** The configured voice when valid, otherwise Kokoro's default. */
export function preferredVoice(configured: string): string {
  return TTS_VOICES.some((voice) => voice.id === configured) ? configured : DEFAULT_TTS_VOICE
}

export function isVoiceId(value: string): boolean {
  return TTS_VOICES.some((voice) => voice.id === value)
}

/** Compact catalog sent to the model, so it can only pick real voice ids. */
export function voiceCatalog(): Array<{ id: string; gender: string; accent: string }> {
  return TTS_VOICES.map((voice) => ({
    id: voice.id,
    gender: voice.note.split(' · ')[0] ?? '',
    accent: voice.note.split(' · ')[1] ?? '',
  }))
}

/**
 * Give every speaker a distinct voice. The model is told to do this, but a
 * duplicate would make a dialogue sound like one person talking to themselves.
 */
export function assignSpeakerVoices(
  speakers: Speaker[],
  preferred: string,
): Map<string, string> {
  const voices = TTS_VOICES.map((voice) => voice.id)
  const used = new Set<string>()
  const assigned = new Map<string, string>()

  for (const speaker of speakers) {
    let voice = isVoiceId(speaker.voice) ? speaker.voice : ''
    if (voice === '' || used.has(voice)) {
      voice = voices.find((id) => !used.has(id)) ?? preferred
    }
    used.add(voice)
    assigned.set(speaker.name, voice)
  }
  return assigned
}
