import test from 'node:test'
import assert from 'node:assert/strict'
import type { AsrSegment } from './types'
import { refineSegments } from './refine'

const RATE = 16_000

function sine(duration: number, from: number, to: number): Float32Array {
  const samples = new Float32Array(Math.round(duration * RATE))
  for (let index = 0; index < samples.length; index += 1) {
    const time = index / RATE
    if (time >= from && time < to) {
      samples[index] = Math.sin(2 * Math.PI * 440 * time) * 0.3
    }
  }
  return samples
}

function segment(start: number, end: number): AsrSegment {
  return { id: 'seg-0', index: 0, text: 'Hello there.', start, end }
}

test('snaps approximate Whisper boundaries to local speech edges', () => {
  const pcm = sine(5, 1, 3)
  const refined = refineSegments([segment(1.25, 2.75)], pcm, 5)[0]
  assert.ok(refined.start > 0.85 && refined.start < 1.1, `start ${refined.start}`)
  assert.ok(refined.end > 2.9 && refined.end < 3.2, `end ${refined.end}`)
})

test('does not stretch a segment into continuous speech', () => {
  const pcm = sine(5, 0, 5)
  const refined = refineSegments([segment(1, 4)], pcm, 5)[0]
  assert.equal(refined.start, 1)
  assert.equal(refined.end, 4)
})

test('leaves timings unchanged when there is no speech', () => {
  const pcm = new Float32Array(5 * RATE)
  const refined = refineSegments([segment(1, 2)], pcm, 5)[0]
  assert.equal(refined.start, 1)
  assert.equal(refined.end, 2)
})

test('never returns an inverted segment', () => {
  const pcm = sine(2, 0.95, 1.05)
  const refined = refineSegments([segment(0.5, 0.6), segment(1.4, 1.5)], pcm, 2)
  for (const item of refined) {
    assert.ok(item.end > item.start)
    assert.ok(item.start >= 0)
    assert.ok(item.end <= 2)
  }
})

test('refines word edges on the word side of the timeline', () => {
  const pcm = sine(6, 1, 3)
  const refined = refineSegments(
    [
      {
        ...segment(0.9, 3.6),
        words: [{ text: 'hello', start: 1.2, end: 3.4 }],
      },
    ],
    pcm,
    6,
  )[0]
  const word = refined.words?.[0]
  assert.ok(word !== undefined)
  assert.ok(word.start > 0.85 && word.start < 1.1, `word start ${word.start}`)
  assert.ok(word.end > 2.9 && word.end < 3.2, `word end ${word.end}`)
})
