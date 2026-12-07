/**
 * Snap Whisper sentence boundaries to local speech onsets/offsets.
 *
 * This is a classic short-time endpoint detector: 20 ms frames with 50 % overlap,
 * short-time RMS energy plus zero-crossing rate, and a double threshold with
 * hysteresis. Only silence↔speech transitions within ±1 s of a Whisper boundary
 * are used, so continuous speech is never stretched to the whole recording.
 */
import type { AsrSegment, AsrWord } from './types'

export interface RefineOptions {
  sampleRate?: number
  /** Search radius around each Whisper boundary. */
  searchSeconds?: number
  frameSeconds?: number
  hopSeconds?: number
}

interface SpeechRun {
  start: number
  end: number
}

const DEFAULT_SAMPLE_RATE = 16_000
const START_PAD = 0.04
const END_PAD = 0.07
const MIN_SPEECH = 0.06
const MIN_SEGMENT = 0.12

function frameFeatures(
  pcm: Float32Array,
  frame: number,
  hop: number,
): { rms: Float32Array; zcr: Float32Array } {
  const frames = pcm.length < frame ? 0 : Math.floor((pcm.length - frame) / hop) + 1
  const rms = new Float32Array(frames)
  const zcr = new Float32Array(frames)
  for (let index = 0; index < frames; index += 1) {
    const offset = index * hop
    let energy = 0
    let crossings = 0
    let previous = pcm[offset] ?? 0
    for (let sample = 0; sample < frame; sample += 1) {
      const value = pcm[offset + sample] ?? 0
      energy += value * value
      if ((value >= 0) !== (previous >= 0)) crossings += 1
      previous = value
    }
    rms[index] = Math.sqrt(energy / frame)
    zcr[index] = crossings / Math.max(1, frame - 1)
  }
  return { rms, zcr }
}

function speechRuns(
  rms: Float32Array,
  zcr: Float32Array,
  frame: number,
  hop: number,
  sampleRate: number,
  duration: number,
): SpeechRun[] {
  if (rms.length === 0) return []
  const sorted = Array.from(rms).sort((left, right) => left - right)
  const p20 = sorted[Math.floor(sorted.length * 0.2)] ?? 0
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0
  if (p95 < 0.001) return []

  const high = Math.max(p20 * 3, p95 * 0.12, 0.001)
  const low = Math.max(p20 * 1.8, high * 0.55, 0.0005)
  const runs: SpeechRun[] = []
  let inSpeech = false
  let startFrame = 0
  let above = 0
  let below = 0

  const pushRun = (endFrame: number): void => {
    const start = (startFrame * hop) / sampleRate
    const end = Math.min(duration, (endFrame * hop + frame) / sampleRate)
    if (end - start >= MIN_SPEECH) runs.push({ start, end })
  }

  for (let index = 0; index < rms.length; index += 1) {
    const voiced = rms[index] >= high && zcr[index] <= 0.55
    if (!inSpeech) {
      above = voiced ? above + 1 : 0
      if (above >= 2) {
        inSpeech = true
        startFrame = index - 1
        below = 0
      }
      continue
    }

    const quiet = rms[index] < low || zcr[index] > 0.65
    below = quiet ? below + 1 : 0
    if (below >= 3) {
      pushRun(index - below)
      inSpeech = false
      above = 0
    }
  }
  if (inSpeech) pushRun(rms.length - 1)
  return runs
}

/** Nearest transition within `limit`; ties resolve to the later value. */
function nearest(values: readonly number[], target: number, limit: number): number | null {
  let best: number | null = null
  let distance = limit
  for (const value of values) {
    const next = Math.abs(value - target)
    if (next <= distance) {
      best = value
      distance = next
    }
  }
  return best
}

/**
 * Word ends often sit in a pause, so the nearest transition can belong to the
 * next word. Search only the word's own side of the timeline.
 */
function nearestWithin(
  values: readonly number[],
  target: number,
  min: number,
  max: number,
): number | null {
  let best: number | null = null
  let distance = Number.POSITIVE_INFINITY
  for (const value of values) {
    if (value < min || value > max) continue
    const next = Math.abs(value - target)
    if (next < distance) {
      best = value
      distance = next
    }
  }
  return best
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/** Words use a tighter window so a word never jumps over its neighbour. */
const WORD_SEARCH = 0.5

function refineWord(
  word: AsrWord,
  starts: readonly number[],
  ends: readonly number[],
  duration: number,
): AsrWord {
  const startHit = nearestWithin(
    starts,
    word.start,
    word.start - WORD_SEARCH,
    word.start + 0.15,
  )
  const endHit = nearestWithin(ends, word.end, word.end - WORD_SEARCH, word.end + 0.15)
  const start = clamp(startHit === null ? word.start : startHit - START_PAD, 0, duration)
  const end = clamp(endHit === null ? word.end : endHit + END_PAD, 0, duration)
  if (end - start < MIN_SPEECH) return word
  return { ...word, start, end }
}

export function refineSegments(
  segments: readonly AsrSegment[],
  pcm: Float32Array,
  duration: number,
  options: RefineOptions = {},
): AsrSegment[] {
  if (segments.length === 0 || pcm.length === 0 || duration <= 0) return [...segments]

  const sampleRate = options.sampleRate ?? DEFAULT_SAMPLE_RATE
  const frame = Math.max(1, Math.round((options.frameSeconds ?? 0.02) * sampleRate))
  const hop = Math.max(1, Math.round((options.hopSeconds ?? 0.01) * sampleRate))
  const { rms, zcr } = frameFeatures(pcm, frame, hop)
  const runs = speechRuns(rms, zcr, frame, hop, sampleRate, duration)
  if (runs.length === 0) return [...segments]

  const search = options.searchSeconds ?? 1
  // A run that starts at 0 or ends at the recording edge has no silence on that
  // side, so its "boundary" is not a speech transition we can trust.
  const starts = runs.filter((run) => run.start > 0.08).map((run) => run.start)
  const ends = runs.filter((run) => run.end < duration - 0.08).map((run) => run.end)

  return segments.map((segment) => {
    const startHit = nearest(starts, segment.start, search)
    const endHit = nearest(ends, segment.end, search)
    const start = clamp(startHit === null ? segment.start : startHit - START_PAD, 0, duration)
    const end = clamp(endHit === null ? segment.end : endHit + END_PAD, 0, duration)
    if (end - start < MIN_SEGMENT) return { ...segment }
    const words = segment.words?.map((word) => refineWord(word, starts, ends, duration))
    return { ...segment, start, end, ...(words === undefined ? {} : { words }) }
  })
}
