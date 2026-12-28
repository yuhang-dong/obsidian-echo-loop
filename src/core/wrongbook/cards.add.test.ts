import test from 'node:test'
import assert from 'node:assert/strict'
import { addCards } from './cards'
import type { WrongCard } from './cards'

const card = (id: string, content: string, trained = 0, mastered = false): WrongCard => ({ id, content, trained, mastered })

test('adding several cards keeps the first issue on top', () => {
  const before = [card('a', 'old')]
  const next = addCards(before, [
    { id: 'b', content: 'first' },
    { id: 'c', content: 'second' },
  ])
  assert.deepEqual(next.map((entry) => entry.id), ['b', 'c', 'a'])
})

test('adding several cards still reopens and dedupes by body', () => {
  const before = [card('a', 'same', 4, true)]
  const next = addCards(before, [
    { id: 'b', content: 'new' },
    { id: 'c', content: ' same ' },
  ])
  assert.deepEqual(next.map((entry) => entry.id), ['b', 'c'])
  assert.equal(next[1]?.trained, 4)
  assert.equal(next[1]?.mastered, false)
})
