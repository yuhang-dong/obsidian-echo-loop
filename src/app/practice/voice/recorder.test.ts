import assert from 'node:assert/strict'
import test from 'node:test'
import { formatSeconds, microphoneError, pickRecordingMime } from './recorder'

test('picks the first recorder MIME the webview supports', () => {
  assert.equal(
    pickRecordingMime((mime) => mime === 'audio/webm' || mime === 'audio/mp4'),
    'audio/webm',
  )
  assert.equal(pickRecordingMime((mime) => mime === 'audio/mp4'), 'audio/mp4')
})

test('falls back to the MediaRecorder default when no MIME is listed', () => {
  assert.equal(pickRecordingMime(() => false), '')
})

test('formats the recording timer without drifting past a minute', () => {
  assert.equal(formatSeconds(0), '0:00')
  assert.equal(formatSeconds(3), '0:03')
  assert.equal(formatSeconds(30), '0:30')
  assert.equal(formatSeconds(65), '1:05')
})

test('turns microphone failures into actionable text', () => {
  assert.match(microphoneError(new DOMException('', 'NotAllowedError')), /权限被拒绝/)
  assert.match(microphoneError(new DOMException('', 'NotFoundError')), /没有找到麦克风/)
  assert.match(microphoneError(new DOMException('', 'NotReadableError')), /占用/)
  assert.match(microphoneError(new Error('boom')), /boom/)
})
