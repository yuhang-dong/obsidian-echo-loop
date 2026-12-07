import test from 'node:test'
import assert from 'node:assert/strict'
import { splitSentences } from './split'

test('keeps titles and initials attached', () => {
  assert.deepEqual(splitSentences('Mr. Smith left early. He waved.'), [
    'Mr. Smith left early.',
    'He waved.',
  ])
})

test('joins hard-wrapped lines and splits paragraphs', () => {
  assert.deepEqual(splitSentences('The city wakes\nslowly. A train\nhums.'), [
    'The city wakes slowly.',
    'A train hums.',
  ])
})

test('keeps a closing quote with its sentence', () => {
  assert.deepEqual(splitSentences('He said, "Go." Then he left.'), ['He said, "Go."', 'Then he left.'])
})

test('treats a company suffix as a sentence end before a capital', () => {
  assert.deepEqual(splitSentences('She works at Acme Inc. The office is quiet.'), [
    'She works at Acme Inc.',
    'The office is quiet.',
  ])
})

test('keeps a company suffix attached before a lowercase word', () => {
  assert.deepEqual(splitSentences('She works at Acme Inc. is hiring.'), [
    'She works at Acme Inc. is hiring.',
  ])
})
