import test from 'node:test'
import assert from 'node:assert/strict'
import { askQuote, buildAskContext } from './askContext'
import type { AskFeedbackContext } from './askContext'

const feedback = {
  verdict: 'needs_work' as const,
  summary: '动词要用第三人称单数。',
  issues: [
    { type: 'grammar' as const, quote: 'wake', problem: '缺少第三人称单数', fix: 'wakes' },
  ],
  corrected: 'The city wakes slowly.',
}

const base = {
  lessonTitle: 'The Quiet City',
  sentenceIndex: 0,
  checkNo: 2,
  zh: '城市慢慢醒来。',
  reference: 'The city wakes slowly.',
  answer: '  The city wake slowly  ',
  feedback,
}

test('freezes the check as the learner saw it', () => {
  const issues = [{ ...feedback.issues[0] }]
  const context = buildAskContext({ ...base, feedback: { ...feedback, issues } })
  assert.equal(context.checkNo, 2)
  assert.equal(context.answer, 'The city wake slowly')
  assert.equal(context.verdict, 'needs_work')
  assert.deepEqual(context.issues, issues)
  // A later edit of the feedback must not reach the snapshot.
  issues[0].fix = 'changed'
  assert.equal(context.issues[0].fix, 'wakes')
})

test('quotes the first issue as one line', () => {
  assert.equal(
    askQuote(buildAskContext(base)),
    '「wake」缺少第三人称单数 → wakes',
  )
})

test('falls back to the summary when there is no issue', () => {
  const context = buildAskContext({
    ...base,
    feedback: { verdict: 'pass', summary: '意思完整。', issues: [], corrected: '' },
  })
  assert.equal(askQuote(context), '意思完整。')
})

test('falls back to the verdict when there is neither', () => {
  const context: AskFeedbackContext = { ...buildAskContext(base), issues: [], summary: '' }
  assert.equal(askQuote(context), '还需要改一改')
})

test('truncates a long quote to one line', () => {
  const context = buildAskContext({
    ...base,
    feedback: {
      ...feedback,
      issues: [
        {
          type: 'meaning',
          quote: 'because of the rain',
          problem: '因果写成了并列，而且漏掉了时间',
          fix: 'That is why he stayed home yesterday',
        },
      ],
    },
  })
  const quote = askQuote(context)
  assert.ok(quote.length <= 44)
  assert.ok(quote.endsWith('…'))
})
