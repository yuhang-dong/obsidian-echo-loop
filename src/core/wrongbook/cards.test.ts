import test from 'node:test'
import assert from 'node:assert/strict'
import {
  activeCards,
  addCard,
  cardIndex,
  incrementTrained,
  insertCard,
  masteredCards,
  newCardId,
  normalizeContent,
  parseCards,
  removeCard,
  sessionQueue,
  setMastered,
  sortByTrained,
} from './cards'
import type { WrongCard } from './cards'

const card = (
  id: string,
  content: string,
  trained = 0,
  mastered = false,
): WrongCard => ({ id, content, trained, mastered })

/** Deterministic stand-in for Math.random: cycles through 0, .2, .4 … */
function countingRandom(): () => number {
  let step = 0
  return () => {
    step += 1
    return (step % 10) / 10
  }
}

test('reads a bare array of cards', () => {
  const cards = parseCards([{ id: 'abc123', content: 'He walks to school.' }])
  assert.deepEqual(cards, [
    { id: 'abc123', content: 'He walks to school.', trained: 0, mastered: false },
  ])
})

test('reads a { cards: [...] } wrapper as well', () => {
  assert.equal(parseCards({ cards: [{ id: 'abc123', content: 'x' }] }).length, 1)
})

test('drops items that carry no content instead of failing the board', () => {
  const cards = parseCards([
    { id: 'abc123' },
    { id: 'def456', content: '   ' },
    'nonsense',
    null,
    { id: 'ghi789', content: 'kept' },
  ])
  assert.deepEqual(cards.map((entry) => entry.content), ['kept'])
})

test('refuses a file that is not a card list instead of reading it as empty', () => {
  assert.throws(() => parseCards({ nope: true }))
  assert.throws(() => parseCards('nonsense'))
  assert.deepEqual(parseCards([]), [])
})

test('normalizes line endings and trims the body', () => {
  assert.equal(normalizeContent('  a\r\nb  '), 'a\nb')
})

test('fills a missing id and replaces a repeated one', () => {
  const cards = parseCards(
    [
      { content: 'first' },
      { id: 'same11', content: 'second' },
      { id: 'same11', content: 'third' },
    ],
    countingRandom(),
  )
  assert.equal(cards.length, 3)
  const ids = cards.map((entry) => entry.id)
  assert.equal(new Set(ids).size, 3)
  assert.equal(ids[1], 'same11')
})

test('new ids avoid the ones already in use', () => {
  const taken = new Set(['aaaaaa', 'bbbbbb'])
  const id = newCardId(taken, countingRandom())
  assert.match(id, /^[a-z2-9]{6}$/)
  assert.equal(taken.has(id), false)
})

test('adding a card puts it first', () => {
  const cards = addCard([card('a', 'old')], 'b', 'new sentence')
  assert.deepEqual(cards.map((entry) => entry.id), ['b', 'a'])
})

test('adding the same body again moves it to the front without duplicating', () => {
  const cards = addCard([card('a', 'one'), card('b', 'two')], 'c', '  two ')
  assert.deepEqual(cards, [card('c', 'two'), card('a', 'one')])
})

test('an empty body is not a card', () => {
  const before = [card('a', 'one')]
  assert.deepEqual(addCard(before, 'b', '   '), before)
})

test('removing a card keeps the rest in order', () => {
  const cards = removeCard([card('a', 'one'), card('b', 'two')], 'a')
  assert.deepEqual(cards, [card('b', 'two')])
})

test('undo puts the card back at its old index', () => {
  const cards = [card('a', 'one'), card('c', 'three')]
  const restored = insertCard(cards, card('b', 'two'), 1)
  assert.deepEqual(restored.map((entry) => entry.id), ['a', 'b', 'c'])
})

test('undo of a body that came back meanwhile does not duplicate it', () => {
  const restored = insertCard([card('z', 'two')], card('b', 'two'), 0)
  assert.deepEqual(restored, [card('b', 'two')])
})

test('keeps a usable training count and treats bad counts as zero', () => {
  const cards = parseCards([
    { id: 'a', content: 'one', trained: 3 },
    { id: 'b', content: 'two', trained: -2 },
    { id: 'c', content: 'three', trained: 1.9 },
    { id: 'd', content: 'four', trained: '7' },
    { id: 'e', content: 'five' },
  ])
  assert.deepEqual(
    cards.map((entry) => entry.trained),
    [3, 0, 1, 0, 0],
  )
})

test('reads mastery only when the field is exactly true', () => {
  const cards = parseCards([
    { id: 'a', content: 'one', mastered: true },
    { id: 'b', content: 'two', mastered: false },
    { id: 'c', content: 'three', mastered: 'true' },
    { id: 'd', content: 'four' },
  ])
  assert.deepEqual(
    cards.map((entry) => entry.mastered),
    [true, false, false, false],
  )
})

test('re-pasting a mastered body reopens the card and keeps its count', () => {
  const cards = addCard([card('a', 'one', 4, true)], 'b', ' one ')
  assert.deepEqual(cards, [card('b', 'one', 4)])
})

test('setMastered only changes the named card and keeps its training count', () => {
  const cards = [card('a', 'one', 2), card('b', 'two', 5, true)]
  assert.deepEqual(setMastered(cards, 'a', true), [card('a', 'one', 2, true), card('b', 'two', 5, true)])
  assert.deepEqual(setMastered(cards, 'b', false), [card('a', 'one', 2), card('b', 'two', 5, false)])
  assert.deepEqual(setMastered(cards, 'missing', true), cards)
})

test('active and mastered lists split the board without reordering', () => {
  const cards = [card('a', 'one', 1, true), card('b', 'two', 0), card('c', 'three', 2)]
  assert.deepEqual(activeCards(cards).map((entry) => entry.id), ['b', 'c'])
  assert.deepEqual(masteredCards(cards).map((entry) => entry.id), ['a'])
})

test('sortByTrained puts the least trained first and keeps stored order on ties', () => {
  const cards = [card('a', 'one', 2), card('b', 'two', 0), card('c', 'three', 0), card('d', 'four', 5)]
  assert.deepEqual(sortByTrained(cards).map((entry) => entry.id), ['b', 'c', 'a', 'd'])
  assert.deepEqual(sortByTrained(cards, 'desc').map((entry) => entry.id), ['d', 'a', 'b', 'c'])
  assert.deepEqual(cards.map((entry) => entry.id), ['a', 'b', 'c', 'd'])
})

test('sessionQueue learns least-trained first, tests most-trained first and skips mastered', () => {
  const cards = [card('a', 'one', 2, true), card('b', 'two', 0), card('c', 'three', 3), card('d', 'four', 1)]
  assert.deepEqual(sessionQueue(cards, 'learn').map((entry) => entry.id), ['b', 'd', 'c'])
  assert.deepEqual(sessionQueue(cards, 'test').map((entry) => entry.id), ['c', 'd', 'b'])
})

test('incrementing a card records one training and leaves the rest alone', () => {
  const cards = [card('a', 'one'), card('b', 'two', 2)]
  const next = incrementTrained(cards, 'b')
  assert.deepEqual(next.map((entry) => entry.trained), [0, 3])
  assert.equal(cards[1]?.trained, 2)
})

test('incrementing a missing id is a no-op', () => {
  const cards = [card('a', 'one')]
  assert.deepEqual(incrementTrained(cards, 'missing'), cards)
})

test('re-pasting the same body keeps its training history', () => {
  const cards = addCard([card('a', 'one', 4)], 'b', ' one ')
  assert.deepEqual(cards, [card('b', 'one', 4)])
})

test('cardIndex reports the row the board clicked', () => {
  assert.equal(cardIndex([card('a', 'one'), card('b', 'two')], 'b'), 1)
  assert.equal(cardIndex([card('a', 'one')], 'missing'), -1)
})
