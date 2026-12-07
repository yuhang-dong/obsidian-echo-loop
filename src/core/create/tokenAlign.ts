/**
 * Deterministic fallback for aligning a script to Whisper segments.
 *
 * The model does the semantic alignment, but model output is not trustworthy
 * enough to own timestamps. This sentence-level dynamic program maps each
 * script sentence to a short, consecutive run of ASR segments by word overlap;
 * anything it cannot match is interpolated later.
 */
import type { AsrSegment } from '../asr/types'

export interface Timing {
  start: number
  end: number
}

const SKIP_ASR = 0.25
const SKIP_DOC = 0.25
const MIN_MATCH = 0.04
const MIN_ACCEPT = 0.12
const MAX_RUN = 3

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token !== '')
}

/** Dice overlap with a length-ratio penalty; 0 for empty input. */
export function similarity(left: readonly string[], right: readonly string[]): number {
  if (left.length === 0 || right.length === 0) return 0
  const counts = new Map<string, number>()
  for (const token of left) counts.set(token, (counts.get(token) ?? 0) + 1)
  let common = 0
  for (const token of right) {
    const count = counts.get(token) ?? 0
    if (count > 0) {
      common += 1
      counts.set(token, count - 1)
    }
  }
  const dice = (2 * common) / (left.length + right.length)
  const ratio = Math.min(left.length, right.length) / Math.max(left.length, right.length)
  return dice * (0.75 + 0.25 * ratio)
}

export function alignByTokens(
  docSentences: readonly string[],
  segments: readonly AsrSegment[],
): Array<Timing | null> {
  const n = docSentences.length
  const m = segments.length
  if (n === 0 || m === 0) return Array.from({ length: n }, () => null)

  const docTokens = docSentences.map(tokenize)
  const asrTokens = segments.map((segment) => tokenize(segment.text))
  const run2 = asrTokens.map((tokens, index) =>
    index > 0 ? asrTokens[index - 1].concat(tokens) : tokens,
  )
  const run3 = asrTokens.map((tokens, index) =>
    index > 1 ? asrTokens[index - 2].concat(asrTokens[index - 1], tokens) : run2[index],
  )
  const merged = (from: number, to: number): readonly string[] => {
    const length = to - from + 1
    if (length <= 1) return asrTokens[to]
    if (length === 2) return run2[to]
    return run3[to]
  }

  const width = m + 1
  const dp = new Float64Array((n + 1) * width).fill(Number.NEGATIVE_INFINITY)
  const choice = new Int8Array((n + 1) * width)
  dp[0] = 0
  for (let j = 1; j <= m; j += 1) {
    dp[j] = dp[j - 1] - SKIP_ASR
    choice[j] = -1
  }
  for (let i = 1; i <= n; i += 1) {
    dp[i * width] = dp[(i - 1) * width] - SKIP_DOC
    choice[i * width] = 0
  }

  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      let best = dp[i * width + (j - 1)] - SKIP_ASR
      let pick = -1
      const skipDoc = dp[(i - 1) * width + j] - SKIP_DOC
      if (skipDoc > best) {
        best = skipDoc
        pick = 0
      }
      const maxRun = Math.min(MAX_RUN, j)
      for (let run = 1; run <= maxRun; run += 1) {
        const score = similarity(docTokens[i - 1], merged(j - run, j - 1))
        if (score < MIN_MATCH) continue
        const total = dp[(i - 1) * width + (j - run)] + score
        if (total > best) {
          best = total
          pick = run
        }
      }
      dp[i * width + j] = best
      choice[i * width + j] = pick
    }
  }

  const ranges: Array<{ from: number; to: number } | null> = Array.from({ length: n }, () => null)
  let i = n
  let j = m
  while (i > 0 && j > 0) {
    const pick = choice[i * width + j]
    if (pick > 0) {
      ranges[i - 1] = { from: j - pick, to: j - 1 }
      i -= 1
      j -= pick
    } else if (pick === 0) {
      i -= 1
    } else {
      j -= 1
    }
  }

  return ranges.map((range, index) => {
    if (range === null) return null
    if (similarity(docTokens[index], merged(range.from, range.to)) < MIN_ACCEPT) return null
    return {
      start: segments[range.from].start,
      end: segments[range.to].end,
    }
  })
}

/** Give every unmatched sentence a playable, non-overlapping range. */
export function fillMissingTimings(
  timings: ReadonlyArray<Timing | null>,
  duration: number,
): Timing[] {
  const total = Math.max(0, duration)
  const out: Array<Timing | null> = timings.map((timing) => {
    if (timing === null) return null
    const start = Math.max(0, Math.min(total, timing.start))
    const end = Math.max(0, Math.min(total, timing.end))
    return end > start ? { start, end } : null
  })

  let index = 0
  while (index < out.length) {
    if (out[index] !== null) {
      index += 1
      continue
    }
    let end = index
    while (end < out.length && out[end] === null) end += 1
    const count = end - index
    const previousEnd = index > 0 ? (out[index - 1]?.end ?? 0) : 0
    const nextStart = end < out.length ? (out[end]?.start ?? total) : total
    const gap = nextStart - previousEnd
    const slot = gap > 0 ? gap / count : Math.max(0.25, total / Math.max(out.length, 1))
    for (let offset = 0; offset < count; offset += 1) {
      const start = previousEnd + slot * offset
      const stop = gap > 0
        ? Math.min(nextStart, start + slot * 0.92)
        : Math.min(total, start + Math.max(0.25, slot * 0.8))
      out[index + offset] = {
        start: Math.max(0, Math.min(total, start)),
        end: Math.max(0, Math.min(total, stop)),
      }
    }
    index = end
  }

  return out.map((timing) => {
    if (timing === null) return { start: 0, end: Math.min(total, 0.1) }
    const start = Math.max(0, Math.min(timing.start, Math.max(0, total - 0.05)))
    const end = Math.max(start + 0.01, Math.min(timing.end, total))
    return { start, end }
  })
}
