import test from 'node:test'
import assert from 'node:assert/strict'
import { translateCardTexts } from './cardText'
import type { TranslateFeedback } from '../practice/translate'

const feedback: TranslateFeedback = {
  verdict: 'needs_work',
  summary: '主谓一致。',
  issues: [
    { type: 'grammar', quote: 'He walk', problem: '第三人称单数', fix: 'He walks' },
    { type: 'meaning', quote: '', problem: '漏了时间', fix: '' },
  ],
  corrected: 'He walks to school every day.',
}

const input = {
  zh: '他每天走路去学校。',
  en: 'He walks to school every day.',
  answer: 'He walk to school.',
  feedback,
}

test('one card is produced for each wrong item', () => {
  const cards = translateCardTexts(input)
  assert.equal(cards.length, 2)
  assert.match(cards[0] ?? '', /^\*\*中译英 · 语法\*\*/)
  assert.match(cards[0] ?? '', /- 语法：「He walk」第三人称单数 → He walks/)
  assert.equal(cards[0]?.includes('漏了时间'), false)
  assert.match(cards[1] ?? '', /^\*\*中译英 · 意思\*\*/)
  assert.match(cards[1] ?? '', /- 意思：漏了时间/)
  assert.equal(cards[1]?.includes('第三人称单数'), false)
})

test('each card keeps the shared prompt, attempt, reference and minimal fix', () => {
  for (const card of translateCardTexts(input)) {
    assert.match(card, /他每天走路去学校。/)
    assert.match(card, /- 我写：He walk to school\./)
    assert.match(card, /- 参考：He walks to school every day\./)
    assert.match(card, /- 最小修改：He walks to school every day\./)
  }
})

test('a sentence without issues still becomes one card with its summary', () => {
  const cards = translateCardTexts({
    ...input,
    feedback: { verdict: 'needs_work', summary: '再写完整一点。', issues: [], corrected: '' },
  })
  assert.equal(cards.length, 1)
  assert.equal(cards[0]?.includes('**这一处**'), false)
  assert.match(cards[0] ?? '', /再写完整一点。/)
})

test('a fix identical to what the learner wrote is not repeated', () => {
  for (const card of translateCardTexts({
    ...input,
    feedback: { ...feedback, corrected: 'He walk to school.' },
  })) {
    assert.equal(card.includes('最小修改'), false)
  }
})

test('the body is stable for the same error', () => {
  assert.deepEqual(translateCardTexts(input), translateCardTexts({ ...input }))
})
