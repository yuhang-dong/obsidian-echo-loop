import test from 'node:test'
import assert from 'node:assert/strict'
import { translateCardText } from './cardText'
import type { TranslateFeedback } from '../practice/translate'

const feedback: TranslateFeedback = {
  verdict: 'needs_work',
  summary: '主谓一致。',
  issues: [
    { type: 'grammar', quote: 'He walk', problem: '第三人称单数', fix: 'He walks' },
    { type: 'meaning', quote: '', problem: '漏了时间', fix: '' },
  ],
  corrected: 'He walks to school.',
}

const input = {
  zh: '他走路去学校。',
  en: 'He walks to school.',
  answer: 'He walk to school.',
  feedback,
}

test('a card carries the prompt, the attempt, the reference and the notes', () => {
  const text = translateCardText(input)
  assert.match(text, /^\*\*中译英\*\*/)
  assert.match(text, /他走路去学校。/)
  assert.match(text, /- 我写：He walk to school\./)
  assert.match(text, /- 参考：He walks to school\./)
  assert.match(text, /- 最小修改：He walks to school\./)
  assert.match(text, /\*\*问题\*\*/)
  assert.match(text, /- 语法：「He walk」第三人称单数 → He walks/)
  assert.match(text, /- 意思：漏了时间\n/)
  assert.match(text, /主谓一致。/)
})

test('a fix identical to what the learner wrote is not repeated', () => {
  const text = translateCardText({
    ...input,
    feedback: { ...feedback, corrected: 'He walk to school.  ' },
  })
  assert.equal(text.includes('最小修改'), false)
})

test('a card without problems has no empty section', () => {
  const text = translateCardText({
    ...input,
    feedback: { verdict: 'needs_work', summary: '再写完整一点。', issues: [], corrected: '' },
  })
  assert.equal(text.includes('**问题**'), false)
  assert.match(text, /再写完整一点。/)
})

test('the body is stable for the same error', () => {
  assert.equal(translateCardText(input), translateCardText({ ...input }))
})
