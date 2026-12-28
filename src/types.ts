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

/** Practice modes a lesson offers; each mode files its attempts under this id. */
export type PracticeKind = 'dictation' | 'translate' | 'prelearn' | 'listen' | 'discuss'

export interface AttemptBase {
  kind: PracticeKind
  at: string
  index: number
  /** Practice run this attempt belonged to, when the version wrote one. */
  runId?: string
}

export interface DictationAttempt extends AttemptBase {
  kind: 'dictation'
  input: string
  accuracy: number
  ops: DiffOp[]
  /** True when the learner asked to see the answer instead of typing one. */
  revealed?: boolean
}

export type TranslateVerdict = 'pass' | 'needs_work'

/** The model only reports these two kinds of problem; see translate-practice.md. */
export interface TranslateIssue {
  type: 'grammar' | 'meaning'
  /** The fragment of the learner's own sentence the note is about. */
  quote: string
  problem: string
  fix: string
}

/**
 * 中译英: the prompt is the Chinese sentence, the answer is the English one.
 * Graded by the model for grammar and coverage, never for matching the key.
 */
export interface TranslateAttempt extends AttemptBase {
  kind: 'translate'
  input: string
  verdict: TranslateVerdict
  issues: TranslateIssue[]
  /** The learner's own sentence with the smallest fix applied. */
  corrected?: string
  summary?: string
}

/** Everything stored for a finished sentence; new modes add a variant above. */
export type Attempt = DictationAttempt | TranslateAttempt

/**
 * A resumable pass through a lesson. `cursor` is the next sentence to present,
 * and `script` invalidates the run when the sentence text changes.
 */
export interface PracticeRun {
  id: string
  lessonId: string
  kind: PracticeKind
  script: string
  cursor: number
  startedAt: string
  updatedAt: string
  completedAt?: string
}

/** Latest run per practice kind; at most one unfinished run per kind. */
export type PracticeRuns = Partial<Record<PracticeKind, PracticeRun>>

/** Persisted practice state: the resumable run and completed full passes. */
export interface PracticeState {
  runs: PracticeRuns
  completed: Partial<Record<PracticeKind, number>>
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

export const DEFAULT_CONFIG: Config = {
  baseUrl: 'https://api.deepseek.com',
  model: 'deepseek-chat',
  asrModel: DEFAULT_ASR_MODEL,
  asrBackend: 'wasm',
  ttsBackend: 'wasm',
  ttsVoice: DEFAULT_TTS_VOICE,
}
