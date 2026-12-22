import test from 'node:test'
import assert from 'node:assert/strict'
import { buildAskInstructions } from './prompt'
import { buildAskContext } from '../../core/practice/askContext'

const context = buildAskContext({
  lessonTitle: 'The Quiet City',
  sentenceIndex: 0,
  checkNo: 2,
  zh: '城市慢慢醒来。',
  reference: 'The city wakes slowly.',
  answer: 'The city wake slowly',
  feedback: {
    verdict: 'needs_work',
    summary: '动词要用第三人称单数。',
    issues: [{ type: 'grammar', quote: 'wake', problem: '缺少第三人称单数', fix: 'wakes' }],
    corrected: 'The city wakes slowly.',
  },
})

test('without a snapshot the helper still says it cannot see the page', () => {
  const instructions = buildAskInstructions(null)
  assert.match(instructions, /你看不到用户正在看的课程/)
  assert.doesNotMatch(instructions, /【这次检查】/)
})

test('a snapshot is rendered as the only allowed context', () => {
  const instructions = buildAskInstructions(context)
  assert.doesNotMatch(instructions, /你看不到用户正在看的课程/)
  assert.match(instructions, /【这次检查】/)
  assert.match(instructions, /城市慢慢醒来。/)
  assert.match(instructions, /「wake」缺少第三人称单数 → wakes/)
  assert.match(instructions, /不要重新批改/)
})

test('offers the knowledge card tool as a proposal, one point per card', () => {
  const instructions = buildAskInstructions(null)
  assert.match(instructions, /suggest_knowledge_card/)
  assert.match(instructions, /多次调用/)
  assert.match(instructions, /不要把两个点塞进一张卡/)
  assert.doesNotMatch(instructions, /最多一张/)
  assert.match(instructions, /不要说「已加入错题本」/)
})

test('unfamiliar words and phrases can also become a card', () => {
  const instructions = buildAskInstructions(null)
  assert.match(instructions, /生词/)
  assert.match(instructions, /短语/)
  assert.match(instructions, /不要因为只是问一个词就不调用/)
})
