import assert from 'node:assert/strict'
import { test } from 'node:test'
import { healStreamingMarkdown } from './streamingMarkdown'

test('closes unfinished bold while streaming', () => {
  assert.equal(healStreamingMarkdown('**This is bol', true), '**This is bol**')
})

test('closes unfinished inline code while streaming', () => {
  assert.equal(healStreamingMarkdown('`inline code', true), '`inline code`')
})

test('an unfinished link stays plain text', () => {
  assert.equal(healStreamingMarkdown('[Click here', true), 'Click here')
})

test('finished markdown is unchanged', () => {
  const done = '**bold** and `code`\n\n- one\n- two'
  assert.equal(healStreamingMarkdown(done, true), done)
})

test('the completed answer is never rewritten', () => {
  assert.equal(healStreamingMarkdown('**This is bol', false), '**This is bol')
})
