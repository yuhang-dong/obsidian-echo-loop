import type { Waveform } from '../../core/audio/waveform'
import type { WaveformView } from './waveformView'
import { clamp } from './waveformView'

function cssColor(element: HTMLElement, name: string, fallback: string): string {
  const value = getComputedStyle(element).getPropertyValue(name).trim()
  return value === '' ? fallback : value
}

/** Draw the visible waveform window and the selected sentence range. */
export function drawWaveform(
  canvas: HTMLCanvasElement,
  waveform: Waveform,
  view: WaveformView,
  start: number,
  end: number,
): void {
  const rect = canvas.getBoundingClientRect()
  const width = Math.max(1, Math.round(rect.width))
  const height = Math.max(1, Math.round(rect.height))
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  const ctx = canvas.getContext('2d')
  if (ctx === null) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)

  const accent = cssColor(canvas, '--interactive-accent', '#7c3aed')
  const muted = cssColor(canvas, '--text-muted', '#888888')
  const border = cssColor(canvas, '--background-modifier-border', '#dddddd')
  const span = Math.max(0.0001, view.end - view.start)
  const startX = clamp(((start - view.start) / span) * width, 0, width)
  const endX = clamp(((end - view.start) / span) * width, 0, width)
  const left = Math.min(startX, endX)
  const right = Math.max(startX, endX)

  ctx.fillStyle = accent
  ctx.globalAlpha = 0.16
  ctx.fillRect(left, 0, right - left, height)

  const center = height / 2
  const peaks = waveform.peaks
  const rate = waveform.binsPerSecond
  for (let x = 0; x < width; x += 1) {
    const fromTime = view.start + (x / width) * span
    const toTime = view.start + ((x + 1) / width) * span
    const from = Math.max(0, Math.floor(fromTime * rate))
    const to = Math.min(peaks.length, Math.max(from + 1, Math.ceil(toTime * rate)))
    let peak = 0
    for (let bin = from; bin < to; bin += 1) {
      if (peaks[bin] > peak) peak = peaks[bin]
    }
    const amplitude = peak * height * 0.42
    const selected = x >= left && x <= right
    ctx.fillStyle = selected ? accent : muted
    ctx.globalAlpha = selected ? 0.8 : 0.45
    if (amplitude > 0.5) ctx.fillRect(x, center - amplitude, 1, amplitude * 2)
  }

  ctx.globalAlpha = 0.5
  ctx.fillStyle = border
  ctx.fillRect(0, center, width, 1)
  ctx.globalAlpha = 1
}
