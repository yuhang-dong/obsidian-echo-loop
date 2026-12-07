import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { Sentence } from '../../types'
import type { Waveform } from '../../core/audio/waveform'
import { TrimHandle } from './TrimHandle'
import { drawWaveform } from './waveformCanvas'
import { usePlayhead } from './usePlayhead'
import { useTrimInteraction } from './useTrimInteraction'
import { useNearViewport } from './useNearViewport'
import { MIN_GAP, clamp, computeWaveformView } from './waveformView'
import type { TrimHandleKind, WaveformView } from './waveformView'

interface Props {
  index: number
  waveform: Waveform
  duration: number
  start: number
  end: number
  playing: boolean
  getPlayhead: () => number
  onChange: (patch: Partial<Sentence>) => void
}

/**
 * Waveform trim editor for one sentence. The two handles are real slider
 * widgets: drag, tap-to-move, arrow keys, PageUp/PageDown, Home/End. Numeric
 * inputs live in the parent as a precise fallback (WCAG 2.5.7 single-pointer
 * alternative), not as the primary interaction.
 */
export function WaveformTrim({
  index,
  waveform,
  duration,
  start,
  end,
  playing,
  getPlayhead,
  onChange,
}: Props) {
  const total = duration > 0 ? duration : Math.max(end, 1)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const plotRef = useRef<HTMLDivElement | null>(null)
  const startHandleRef = useRef<HTMLDivElement | null>(null)
  const endHandleRef = useRef<HTMLDivElement | null>(null)
  const playheadRef = useRef<HTMLDivElement | null>(null)
  const drawRef = useRef<() => void>(() => undefined)
  const [view, setView] = useState<WaveformView>(() => computeWaveformView(start, end, total))
  const viewRef = useRef(view)
  // Every sentence keeps its waveform; only the ones near the viewport paint.
  const painting = useNearViewport(plotRef)

  const timeToPercent = (time: number): number => {
    const span = Math.max(0.0001, view.end - view.start)
    return clamp(((time - view.start) / span) * 100, 0, 100)
  }

  const timeFromClientX = (clientX: number): number => {
    const plot = plotRef.current
    if (plot === null) return start
    const current = viewRef.current
    const rect = plot.getBoundingClientRect()
    const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1)
    return current.start + ratio * (current.end - current.start)
  }

  const clampBoundary = (handle: TrimHandleKind, time: number): number => {
    const min = handle === 'start' ? 0 : start + MIN_GAP
    const max = handle === 'start' ? end - MIN_GAP : total
    return Math.round(clamp(time, min, max) * 100) / 100
  }

  const updateHandle = (handle: TrimHandleKind, time: number): void => {
    const value = clampBoundary(handle, time)
    onChange(handle === 'start' ? { start: value } : { end: value })
  }

  const {
    dragging,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onLostPointerCapture,
    keyDown,
  } = useTrimInteraction({
    plotRef,
    startHandleRef,
    endHandleRef,
    viewRef,
    view,
    start,
    end,
    total,
    timeFromClientX,
    updateHandle,
  })

  useEffect(() => {
    if (dragging !== null) return
    const next = computeWaveformView(start, end, total)
    viewRef.current = next
    setView(next)
  }, [start, end, total, dragging])

  useEffect(() => {
    if (!painting) return
    const canvas = canvasRef.current
    if (canvas === null) return
    const render = (): void => {
      drawWaveform(canvas, waveform, view, start, end)
    }
    drawRef.current = render
    render()
  }, [painting, waveform, view, start, end])

  useEffect(() => {
    if (!painting) return
    const canvas = canvasRef.current
    if (canvas === null) return
    const render = (): void => drawRef.current()

    let sizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', render)
    } else {
      sizeObserver = new ResizeObserver(render)
      sizeObserver.observe(canvas)
    }

    // Obsidian switches themes by changing a class/style on <body>; canvas
    // colors do not follow CSS variables on their own.
    let themeObserver: MutationObserver | null = null
    if (typeof MutationObserver !== 'undefined') {
      themeObserver = new MutationObserver(render)
      themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class', 'style'] })
    }

    return () => {
      window.removeEventListener('resize', render)
      sizeObserver?.disconnect()
      themeObserver?.disconnect()
    }
  }, [painting])

  usePlayhead(playheadRef, playing, view, getPlayhead)

  return (
    <>
      <div className="el-trim">
        <div
          ref={plotRef}
          className="el-trim__plot"
          role="group"
          aria-label={`第 ${index + 1} 句时间范围`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onLostPointerCapture={onLostPointerCapture}
        >
          <canvas ref={canvasRef} className="el-trim__canvas" aria-hidden="true" />
          <TrimHandle
            kind="start"
            label={`第 ${index + 1} 句起点`}
            value={start}
            min={0}
            max={Math.max(0, end - MIN_GAP)}
            left={timeToPercent(start)}
            active={dragging === 'start'}
            handleRef={startHandleRef}
            onKeyDown={keyDown('start')}
          />
          <TrimHandle
            kind="end"
            label={`第 ${index + 1} 句终点`}
            value={end}
            min={Math.min(total, start + MIN_GAP)}
            max={total}
            left={timeToPercent(end)}
            active={dragging === 'end'}
            handleRef={endHandleRef}
            onKeyDown={keyDown('end')}
          />
          <div ref={playheadRef} className="el-trim__playhead" aria-hidden="true" />
        </div>
      </div>
    </>
  )
}
