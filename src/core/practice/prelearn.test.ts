import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parsePrelearnLookup,
  prelearnMessages,
  selectedPhrase,
  tokenizeSentence,
} from './prelearn'

test('words carry indexes and spacing stays outside them', () => {
  const tokens = tokenizeSentence("There're lots of apps, for that.")
  assert.equal(tokens.map((token) => token.text).join(''), "There're lots of apps, for that.")
  const words = tokens.filter((token) => token.word)
  assert.deepEqual(words.map((token) => token.text), ["There're", 'lots', 'of', 'apps', 'for', 'that'])
  assert.deepEqual(words.map((token) => token.wordIndex), [0, 1, 2, 3, 4, 5])
})

test('a phrase keeps the spacing and punctuation between its words', () => {
  const tokens = tokenizeSentence('There are lots of apps, for that.')
  const phrase = selectedPhrase(tokens, 5, 6)
  assert.equal(phrase, 'for that')
  assert.equal(selectedPhrase(tokens, 6, 5), 'for that')
  assert.equal(selectedPhrase(tokens, 0, 6), 'There are lots of apps, for that')
})

test('an out-of-range phrase is empty instead of throwing', () => {
  assert.equal(selectedPhrase(tokenizeSentence('Hi there.'), -1, 0), '')
  assert.equal(selectedPhrase(tokenizeSentence('Hi there.'), 0, 1.5), '')
})

test('the lookup prompt sends both the word and its sentence', () => {
  const messages = prelearnMessages('for that', 'There are lots of apps for that.')
  assert.equal(messages.length, 2)
  assert.match(messages[0]?.content ?? '', /只输出 JSON/)
  assert.match(messages[1]?.content ?? '', /所在句：There are lots of apps for that\./)
  assert.match(messages[1]?.content ?? '', /选中的词或词组：for that/)
})

test('a lookup keeps readable fields and falls back to the selected term', () => {
  const lookup = parsePrelearnLookup(
    {
      pronunciation: '/fɔːr ðæt/',
      partOfSpeech: 'phrase',
      meaning: '为此',
      usage: '表示目的',
      example: 'There are apps for that.',
      exampleZh: '有应用能办到。',
    },
    'for that',
  )
  assert.deepEqual(lookup, {
    term: 'for that',
    pronunciation: '/fɔːr ðæt/',
    partOfSpeech: 'phrase',
    meaning: '为此',
    usage: '表示目的',
    example: 'There are apps for that.',
    exampleZh: '有应用能办到。',
  })
})

test('a lookup without a meaning is rejected', () => {
  assert.equal(parsePrelearnLookup({ term: 'x' }, 'x'), null)
  assert.equal(parsePrelearnLookup(null, 'x'), null)
})
