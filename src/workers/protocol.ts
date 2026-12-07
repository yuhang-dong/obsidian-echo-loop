import type { AsrSegment } from '../core/asr/types'
import type { SpeechBackend } from '../types'

/** A Transformers.js progress event, forwarded verbatim. */
export interface SpeechProgress {
  status?: string
  name?: string
  file?: string
  progress?: number
  loaded?: number
  total?: number
}

export type AsrRequest =
  | { type: 'load'; id: number; model: string; device: SpeechBackend }
  | { type: 'transcribe'; id: number; audio: Float32Array; duration: number }
  | { type: 'dispose'; id: number }

export type AsrResponse =
  | { type: 'progress'; id: number; info: SpeechProgress }
  | { type: 'ready'; id: number; model: string; backend: SpeechBackend }
  | { type: 'result'; id: number; text: string; segments: AsrSegment[]; duration: number }
  | { type: 'error'; id: number; message: string }

export type TtsRequest =
  | { type: 'load'; id: number; model: string; device: SpeechBackend }
  | { type: 'synthesize'; id: number; text: string; voice: string; speed: number }
  | { type: 'dispose'; id: number }

export type TtsResponse =
  | { type: 'progress'; id: number; info: SpeechProgress }
  | { type: 'ready'; id: number; model: string; backend: SpeechBackend }
  | { type: 'result'; id: number; audio: Float32Array; sampleRate: number }
  | { type: 'error'; id: number; message: string }
