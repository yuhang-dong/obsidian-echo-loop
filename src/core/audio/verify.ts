export interface AudioCheck {
  /** Every sample is a finite number; NaN comes from broken fp16 kernels. */
  finite: boolean
  peak: number
  rms: number
  seconds: number
}

const MIN_SECONDS = 0.1
const MIN_PEAK = 0.02
const MIN_RMS = 0.002

/** Cheap statistics used to trust a model's output before using it. */
export function inspectAudio(samples: Float32Array, sampleRate: number): AudioCheck {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) {
    return { finite: false, peak: 0, rms: 0, seconds: 0 }
  }
  let peak = 0
  let sumSquares = 0
  let finite = true
  for (const sample of samples) {
    if (!Number.isFinite(sample)) {
      finite = false
      break
    }
    const magnitude = Math.abs(sample)
    if (magnitude > peak) peak = magnitude
    sumSquares += sample * sample
  }
  const rms = finite && samples.length > 0 ? Math.sqrt(sumSquares / samples.length) : 0
  return { finite, peak, rms, seconds: samples.length / sampleRate }
}

/**
 * Rejects silence, NaNs and truncated output. It cannot judge intelligibility,
 * so a GPU that returns finite but garbled audio still passes.
 */
export function isUsableSpeech(samples: Float32Array, sampleRate: number): boolean {
  const check = inspectAudio(samples, sampleRate)
  return check.finite && check.seconds >= MIN_SECONDS && check.peak >= MIN_PEAK && check.rms >= MIN_RMS
}
