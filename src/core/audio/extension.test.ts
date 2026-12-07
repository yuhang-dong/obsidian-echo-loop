import test from 'node:test'
import assert from 'node:assert/strict'
import { audioExtension } from './extension'

test('maps common MIME types and file extensions', () => {
  assert.equal(audioExtension(new Blob([], { type: 'audio/mpeg' })), 'mp3')
  assert.equal(audioExtension(new Blob([], { type: 'audio/wav' })), 'wav')
  assert.equal(audioExtension(new Blob([], { type: '' })), 'mp3')
})

test('falls back to the filename extension', () => {
  const file = new File([], 'lesson.m4a', { type: '' })
  assert.equal(audioExtension(file), 'm4a')
})
