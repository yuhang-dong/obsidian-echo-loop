/**
 * Downsampled absolute peaks for drawing a waveform. One bin per 10 ms keeps a
 * 30-minute lesson under a megabyte while still showing individual syllables.
 */
export interface Waveform {
  /** 0–1 normalized peak amplitude. */
  peaks: Float32Array
  binsPerSecond: number
}

export function computeWaveform(
  samples: Float32Array,
  duration: number,
  binsPerSecond = 100,
): Waveform {
  const rate = Math.max(1, Math.round(binsPerSecond))
  const bins = Math.max(1, Math.ceil(Math.max(0, duration) * rate))
  const peaks = new Float32Array(bins)
  if (samples.length === 0) return { peaks, binsPerSecond: rate }

  const step = samples.length / bins
  let max = 0
  for (let bin = 0; bin < bins; bin += 1) {
    const from = Math.floor(bin * step)
    const to = Math.min(samples.length, Math.max(from + 1, Math.floor((bin + 1) * step)))
    let peak = 0
    for (let index = from; index < to; index += 1) {
      const value = Math.abs(samples[index])
      if (value > peak) peak = value
    }
    peaks[bin] = peak
    if (peak > max) max = peak
  }

  if (max > 0) {
    // Normalize against the 99th percentile so one door slam cannot flatten
    // the rest of the lesson.
    const sorted = Array.from(peaks).sort((left, right) => left - right)
    const index = Math.max(0, Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99)))
    const reference = sorted[index] > 0 ? sorted[index] : max
    for (let bin = 0; bin < bins; bin += 1) {
      peaks[bin] = Math.min(1, peaks[bin] / reference)
    }
  }
  return { peaks, binsPerSecond: rate }
}
