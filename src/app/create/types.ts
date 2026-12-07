import type { Config, Sentence, Speaker } from '../../types'
import type { ChatFn } from '../../core/llm'
import type { Waveform } from '../../core/audio/waveform'

export interface CreateFormValues {
  title: string
  text: string
  file: File | null
}

export type CreateStage = 'decode' | 'transcribe' | 'clean' | 'align' | 'plan' | 'tts' | 'mix'

export interface CreateProgress {
  stage: CreateStage
  message: string
  /** 0–100 when the current stage reports real progress. */
  percent?: number
  current?: number
  total?: number
  /** A fallback that stays visible for the rest of the run, e.g. WebGPU → WASM. */
  notice?: string
}

/** Everything the confirmation page needs before the lesson is written. */
export interface DraftLesson {
  title: string
  source: 'text' | 'audio' | 'mixed'
  duration: number
  sentences: Sentence[]
  speakers: Speaker[]
  /** Uploaded recording or freshly synthesized WAV, held until save. */
  audio: Blob
  audioExt: string
  generated: boolean
  /** Downsampled peaks for the trim editor. */
  waveform: Waveform
  /**
   * Editing an existing lesson without touching its audio: save keeps the
   * stored media path instead of writing the blob back to the vault.
   */
  audioUnchanged?: boolean
}

export interface PrepareOptions {
  config: Config
  chat: ChatFn
  input: CreateFormValues
  onProgress: (progress: CreateProgress) => void
  /** Aborting stops the current stage and terminates any running model work. */
  signal?: AbortSignal
}

export const STAGE_LABELS: Record<CreateStage, string> = {
  decode: '读取音频',
  transcribe: '识别语音',
  clean: '整理文稿',
  align: '对齐文稿',
  plan: '规划课程',
  tts: '合成语音',
  mix: '拼接音频',
}

export function stageLabel(stage: CreateStage): string {
  return STAGE_LABELS[stage]
}
