/** Geometry shared by the trim component and its canvas renderer. */
export type TrimHandleKind = 'start' | 'end'

export interface WaveformView {
  start: number
  end: number
}

export const MIN_GAP = 0.05
export const COARSE_STEP = 0.05
export const FINE_STEP = 0.01

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/** Show at least one second of context on both sides, capped at three. */
export function computeWaveformView(start: number, end: number, total: number): WaveformView {
  const span = Math.max(0.4, end - start)
  const margin = Math.max(1, Math.min(3, span * 0.5))
  const viewStart = Math.max(0, start - margin)
  const viewEnd = Math.min(total, Math.max(viewStart + 0.2, end + margin))
  return { start: viewStart, end: viewEnd }
}
