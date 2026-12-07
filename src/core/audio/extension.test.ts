import test from 'node:test'
import assert from 'node:assert/strict'
import { audioExtension, extensionOfPath, mimeForExtension } from './extension'

test('maps common MIME types and file extensions', () => {
  assert.equal(audioExtension(new Blob([], { type: 'audio/mpeg' })), 'mp3')
  assert.equal(audioExtension(new Blob([], { type: 'audio/wav' })), 'wav')
  assert.equal(audioExtension(new Blob([], { type: '' })), 'mp3')
})

test('falls back to the filename extension', () => {
  const file = new File([], 'lesson.m4a', { type: '' })
  assert.equal(audioExtension(file), 'm4a')
})

test('maps a stored extension back to a MIME type', () => {
  assert.equal(mimeForExtension('mp3'), 'audio/mpeg')
  assert.equal(mimeForExtension('WAV'), 'audio/wav')
  assert.equal(mimeForExtension('unknown'), 'audio/mpeg')
})

test('reads the extension of a vault media path', () => {
  assert.equal(extensionOfPath('EnglishLearning/media/lesson-abc.mp3'), 'mp3')
  assert.equal(extensionOfPath('EnglishLearning/media/lesson-abc'), 'mp3')
})
