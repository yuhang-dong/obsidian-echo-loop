import test from 'node:test'
import assert from 'node:assert/strict'
import { knowledgeCardText } from './knowledgeCard'

const point = {
  title: '一般现在时：第三人称单数加 -s',
  rule: '主语是 he / she / it 或单数名词时，一般现在时的动词加 -s。',
  example: 'The city wakes slowly.',
}

test('writes one markdown card with the example and the source', () => {
  assert.equal(
    knowledgeCardText(point, { lessonTitle: 'The Quiet City', sentenceIndex: 0 }),
    [
      '**知识点 · 一般现在时：第三人称单数加 -s**',
      '',
      '主语是 he / she / it 或单数名词时，一般现在时的动词加 -s。',
      '',
      '- 例：The city wakes slowly.',
      '',
      '> 出自《The Quiet City》第 1 句',
    ].join('\n'),
  )
})

test('omits the source line when there is no check behind the card', () => {
  const text = knowledgeCardText(point, null)
  assert.doesNotMatch(text, /出自/)
  assert.match(text, /例：The city wakes slowly\./)
})

test('a vocabulary point writes the same markdown shape as a rule card', () => {
  const text = knowledgeCardText({
    title: 'abandon：放弃',
    rule: '动词，表示“放弃、抛弃”，常用 abandon doing sth。',
    example: 'They abandoned the plan.',
  })
  assert.match(text, /^\*\*知识点 · abandon：放弃\*\*/)
  assert.match(text, /- 例：They abandoned the plan\./)
})

test('adds the optional contrast as its own line', () => {
  const text = knowledgeCardText({ ...point, contrast: '× The city wake slowly.' })
  assert.match(text, /- 易错：× The city wake slowly\./)
})

test('flattens newlines so a field cannot break the markdown block', () => {
  const text = knowledgeCardText({
    ...point,
    title: '  一般现在时\n第三人称  ',
  })
  assert.match(text, /^\*\*知识点 · 一般现在时 第三人称\*\*/)
})

test('clamps a runaway field and keeps the ellipsis', () => {
  const text = knowledgeCardText({ ...point, rule: 'a'.repeat(400) })
  const rule = text.split('\n')[2]
  assert.equal(rule.length, 160)
  assert.ok(rule.endsWith('…'))
})

test('refuses a card with no title or rule', () => {
  assert.equal(knowledgeCardText({ ...point, title: '   ' }), '')
  assert.equal(knowledgeCardText({ ...point, rule: '' }), '')
})
