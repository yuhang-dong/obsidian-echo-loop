export interface Sentence {
  /** English text after cleanup. */
  en: string
  /** Simplified Chinese translation, may be empty. */
  zh: string
  /** Seconds from the start of the audio; 0 when the lesson has no audio. */
  start: number
  end: number
  /** Speaker label when the lesson was generated from a dialogue script. */
  speaker?: string
  /** Kokoro voice id used for this sentence, when the audio was synthesized. */
  voice?: string
  /** Text actually sent to Kokoro; expands numbers and drops stage directions. */
  ttsText?: string
}

export interface Speaker {
  name: string
  voice: string
}

export interface Lesson {
  id: string
  title: string
  /** Vault-relative path of the audio attachment, when there is one. */
  audio?: string
  /** Seconds; 0 when unknown. */
  duration: number
  createdAt: string
  /**
   * `text` was synthesized from a script, `audio` was transcribed, and
   * `mixed` used a script aligned to an uploaded recording.
   */
  source: 'text' | 'audio' | 'mixed'
  /** Only present when the audio was synthesized from a dialogue script. */
  speakers?: Speaker[]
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

/**
 * Inference backend shared by the Whisper and Kokoro workers. WASM runs
 * everywhere; WebGPU needs an adapter and its own weights (Whisper fp16,
 * Kokoro fp32).
 */
export type SpeechBackend = 'wasm' | 'webgpu'

/** Narrower name for ASR call sites; it is the same union. */
export type AsrBackend = SpeechBackend

/** Non-secret settings only. The API key lives in the OS keychain. */
export interface Config {
  baseUrl: string
  model: string
  asrModel: string
  asrBackend: AsrBackend
  ttsBackend: SpeechBackend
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
  asrBackend: 'wasm',
  ttsBackend: 'wasm',
  ttsVoice: DEFAULT_TTS_VOICE,
}
