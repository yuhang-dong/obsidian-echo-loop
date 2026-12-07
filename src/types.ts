export interface Sentence {
  /** English text after cleanup. */
  en: string
  /** Simplified Chinese translation, may be empty. */
  zh: string
  /** Seconds from the start of the audio; 0 when the lesson has no audio. */
  start: number
  end: number
}

export interface Lesson {
  id: string
  title: string
  /** Vault-relative path of the audio attachment, when there is one. */
  audio?: string
  /** Seconds; 0 when unknown. */
  duration: number
  createdAt: string
  source: 'text' | 'audio'
  sentences: Sentence[]
}

export interface Attempt {
  at: string
  index: number
  input: string
  accuracy: number
  ops: DiffOp[]
  /** True when the learner asked to see the answer instead of typing one. */
  revealed?: boolean
}

export type DiffOp =
  | { type: 'equal'; text: string }
  | { type: 'missing'; text: string }
  | { type: 'extra'; text: string }

import { DEFAULT_ASR_MODEL, DEFAULT_TTS_VOICE } from './core/models/catalog'

/** Non-secret settings only. The API key lives in the OS keychain. */
export interface Config {
  baseUrl: string
  model: string
  asrModel: string
  ttsVoice: string
}

/** On-disk shape: 0.1.0 wrote `apiKey` here; it is migrated and removed. */
export interface StoredConfig extends Config {
  apiKey?: string
}

export const DEFAULT_CONFIG: Config = {
  baseUrl: 'https://api.deepseek.com',
  model: 'deepseek-chat',
  asrModel: DEFAULT_ASR_MODEL,
  ttsVoice: DEFAULT_TTS_VOICE,
}
