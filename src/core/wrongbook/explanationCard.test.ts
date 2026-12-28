import test from 'node:test'
import assert from 'node:assert/strict'
import { explanationCardText } from './explanationCard'
import type { FillQuestion, TranslateQuestion } from './questionTypes'

const fill: FillQuestion = {
  kind: 'fill',
  prompt: '把空格里缺少的词填上',
  stem: 'There are lots of apps ___.',
  explanation: '表示“为此”用 for that。',
  focus: 'for that',
  answers: ['for that'],
}

test('an explanation card keeps the prompt, answer, focus and explanation', () => {
  const text = explanationCardText(fill)
  assert.match(text, /^\*\*错题解析\*\*/)
  assert.match(text, /There are lots of apps ___\./)
  assert.match(text, /- 答案：for that/)
  assert.match(text, /- 考点：for that/)
  assert.match(text, /\*\*解析\*\*\n表示“为此”用 for that。/)
})

test('a question without an explanation is not offered as a card', () => {
  assert.equal(explanationCardText({ ...fill, explanation: '   ' }), '')
})

test('a translation card uses its reference wording', () => {
  const translate: TranslateQuestion = {
    kind: 'translate',
    prompt: '翻译',
    stem: '这些方面有很多应用。',
    explanation: 'about these aspects 是生造搭配。',
    focus: 'for that',
    reference: 'There are lots of apps for that.',
    mustUse: ['for that'],
    answers: ['There are lots of apps for that.'],
  }
  assert.match(explanationCardText(translate), /- 答案：There are lots of apps for that\./)
})
