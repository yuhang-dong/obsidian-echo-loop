import type { Timing } from '../create/tokenAlign'

export interface MixedSpeech {
  samples: Float32Array
  sampleRate: number
  duration: number
  timings: Timing[]
}

export interface MixOptions {
  /** Silence before the first sentence, so playback does not clip. */
  lead?: number
  /** Pause between sentences. */
  gap?: number
  /** Silence after the last sentence. */
  tail?: number
}

const DEFAULTS: Required<MixOptions> = { lead: 0.2, gap: 0.35, tail: 0.4 }

/**
 * Concatenate Kokoro clips into one lesson track and return the sentence ranges
 * produced by that concatenation. Timings are therefore exact, not estimated.
 */
export function mixSpeech(
  clips: readonly Float32Array[],
  sampleRate: number,
  options: MixOptions = {},
): MixedSpeech {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) throw new Error('语音采样率无效')
  if (clips.length === 0) throw new Error('没有可拼接的语音')
  for (const clip of clips) {
    if (clip.length === 0) throw new Error('有一段语音是空的')
  }

  const rate = Math.max(1, Math.round(sampleRate))
  const lead = Math.round((options.lead ?? DEFAULTS.lead) * rate)
  const gap = Math.round((options.gap ?? DEFAULTS.gap) * rate)
  const tail = Math.round((options.tail ?? DEFAULTS.tail) * rate)
  const total =
    lead +
    tail +
    gap * (clips.length - 1) +
    clips.reduce((sum, clip) => sum + clip.length, 0)
  const samples = new Float32Array(total)
  const timings: Timing[] = []

  let offset = lead
  for (const [index, clip] of clips.entries()) {
    samples.set(clip, offset)
    timings.push({
      start: offset / rate,
      end: (offset + clip.length) / rate,
    })
    offset += clip.length
    if (index < clips.length - 1) offset += gap
  }

  return {
    samples,
    sampleRate: rate,
    duration: total / rate,
    timings,
  }
}
