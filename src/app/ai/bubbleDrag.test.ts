import test from 'node:test'
import assert from 'node:assert/strict'
import { BUBBLE_MARGIN, BUBBLE_STEP, clampOffset, nudgeOffset } from './bubbleDrag'

/** A 48px launcher parked 20px from the bottom-right corner of an 800×600 view. */
const frame = { left: 800 - 20 - 48, top: 600 - 20 - 48, width: 48, height: 48 }
const viewport = { width: 800, height: 600, bottomInset: 0 }

test('an offset inside the viewport is left alone', () => {
  assert.deepEqual(clampOffset({ x: 0, y: 0 }, frame, viewport), { x: 0, y: 0 })
  assert.deepEqual(clampOffset({ x: -100, y: -200 }, frame, viewport), { x: -100, y: -200 })
})

test('the launcher cannot be dragged past the left or top edge', () => {
  assert.deepEqual(clampOffset({ x: -5000, y: -5000 }, frame, viewport), {
    x: BUBBLE_MARGIN - frame.left,
    y: BUBBLE_MARGIN - frame.top,
  })
})

test('the launcher cannot be dragged past the right edge', () => {
  const clamped = clampOffset({ x: 5000, y: 0 }, frame, viewport)
  assert.equal(clamped.x, viewport.width - BUBBLE_MARGIN - frame.width - frame.left)
  assert.equal(
    frame.left + clamped.x + frame.width,
    viewport.width - BUBBLE_MARGIN,
    'the right edge keeps the margin',
  )
})

test('the bottom clamp also clears the safe-area inset', () => {
  const clamped = clampOffset({ x: 0, y: 5000 }, frame, { ...viewport, bottomInset: 34 })
  assert.equal(clamped.y, viewport.height - 34 - BUBBLE_MARGIN - frame.height - frame.top)
})

test('a viewport smaller than the launcher keeps the leading edge instead of NaN', () => {
  const tiny = { width: 30, height: 30, bottomInset: 0 }
  const clamped = clampOffset({ x: 100, y: 100 }, frame, tiny)
  assert.equal(Number.isFinite(clamped.x), true)
  assert.equal(clamped.x, BUBBLE_MARGIN - frame.left)
  assert.equal(clamped.y, BUBBLE_MARGIN - frame.top)
})

test('shift + an arrow nudges one step without leaving the viewport', () => {
  const centred = { left: 300, top: 200, width: 48, height: 48 }
  assert.deepEqual(nudgeOffset({ x: 0, y: 0 }, centred, viewport, 'ArrowLeft'), {
    x: -BUBBLE_STEP,
    y: 0,
  })
  assert.deepEqual(nudgeOffset({ x: 0, y: 0 }, centred, viewport, 'ArrowUp'), {
    x: 0,
    y: -BUBBLE_STEP,
  })
  assert.deepEqual(nudgeOffset({ x: 0, y: 0 }, centred, viewport, 'ArrowDown'), {
    x: 0,
    y: BUBBLE_STEP,
  })
  // Already against the right edge: another nudge changes nothing.
  const atEdge = { x: viewport.width - BUBBLE_MARGIN - frame.width - frame.left, y: 0 }
  assert.deepEqual(nudgeOffset(atEdge, frame, viewport, 'ArrowRight'), atEdge)
  // Keys that are not arrows never move the launcher.
  assert.deepEqual(nudgeOffset({ x: 0, y: 0 }, centred, viewport, 'Enter'), { x: 0, y: 0 })
})
