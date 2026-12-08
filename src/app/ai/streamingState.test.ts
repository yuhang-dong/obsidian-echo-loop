import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { AskMessage } from '../../platform/ai/ask'
import { streamState } from './streamingState'

function message(id: string, role: 'user' | 'assistant', text: string): AskMessage {
  return { id, role, parts: [{ type: 'text', text }] }
}

test('a finished answer keeps no caret while the next question is pending', () => {
  const messages = [
    message('a1', 'assistant', '上一句回答'),
    message('u2', 'user', '新问题'),
  ]
  assert.deepEqual(streamState(messages, true), { waiting: true, streamingId: undefined })
})

test('the final assistant message owns the caret while it streams', () => {
  const messages = [
    message('u1', 'user', '问题'),
    message('a1', 'assistant', '正在生成'),
  ]
  assert.deepEqual(streamState(messages, true), { waiting: false, streamingId: 'a1' })
})

test('an empty streaming reply shows dots instead of a caret', () => {
  const messages = [message('u1', 'user', '问题'), message('a1', 'assistant', '')]
  assert.deepEqual(streamState(messages, true), { waiting: true, streamingId: undefined })
})

test('nothing streams when idle', () => {
  const messages = [message('u1', 'user', '问题'), message('a1', 'assistant', '答完了')]
  assert.deepEqual(streamState(messages, false), { waiting: false, streamingId: undefined })
})
