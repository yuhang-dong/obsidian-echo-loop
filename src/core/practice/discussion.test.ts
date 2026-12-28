import test from 'node:test'
import assert from 'node:assert/strict'
import type { Lesson } from '../../types'
import {
  canSendReviewedReply,
  discussReviewMessages,
  discussionMessages,
  parseDiscussReview,
} from './discussion'
import type { DiscussReview, DiscussTurn } from './discussion'

const lesson: Pick<Lesson, 'title' | 'sentences'> = {
  title: 'The Quiet City',
  sentences: [{ en: 'The city wakes slowly.', zh: '', start: 0, end: 1 }],
}

test('the first chat message is a hidden seed; later turns are the real history', () => {
  const first = discussionMessages(lesson, [])
  assert.equal(first[0]?.role, 'system')
  assert.match(first[0]?.content ?? '', /The Quiet City/)
  assert.equal(first.length, 2)
  assert.match(first[1]?.content ?? '', /请开始这场讨论/)

  const history: DiscussTurn[] = [
    { role: 'assistant', text: 'What did you notice?' },
    { role: 'user', text: 'It wakes slowly.' },
  ]
  const next = discussionMessages(lesson, history)
  assert.equal(next.length, 3)
  assert.equal(next[1]?.content, 'What did you notice?')
  assert.equal(next[2]?.content, 'It wakes slowly.')
})

test('the sidecar prompt contains the recent chat and the reply to check', () => {
  const messages = discussReviewMessages(
    lesson,
    [
      { role: 'assistant', text: 'How does the city begin?' },
      { role: 'user', text: 'The city wake slowly.' },
    ],
    'The city wake slowly.',
  )
  assert.equal(messages.length, 2)
  assert.match(messages[0]?.content ?? '', /只检查学习者刚发的这一条回复/)
  assert.match(messages[1]?.content ?? '', /小EI：How does the city begin\?/)
  assert.match(messages[1]?.content ?? '', /【学生刚发的回复】\nThe city wake slowly\./)
})

test('an ok review keeps the reply unchanged and has no issues', () => {
  assert.deepEqual(
    parseDiscussReview(
      { verdict: 'ok', corrected: 'The city wakes slowly.', issues: [] },
      'The city wakes slowly.',
    ),
    { verdict: 'ok', corrected: 'The city wakes slowly.', issues: [] },
  )
})

test('an issue or a correction turns a claimed ok into needs_work', () => {
  const issue = { type: 'grammar', quote: 'wake', problem: '主谓一致', fix: 'wakes' }
  assert.equal(
    parseDiscussReview(
      { verdict: 'ok', corrected: 'The city wake slowly.', issues: [issue] },
      'The city wake slowly.',
    )?.verdict,
    'needs_work',
  )
  const changed = parseDiscussReview(
    { verdict: 'ok', corrected: 'The city wakes slowly.', issues: [] },
    'The city wake slowly.',
  )
  assert.equal(changed?.verdict, 'needs_work')
  assert.equal(changed?.issues.length, 0)
})

test('a correction without issues is kept, and empty feedback is rejected', () => {
  assert.deepEqual(
    parseDiscussReview(
      { verdict: 'needs_work', corrected: 'The city wakes slowly.' },
      'The city wake slowly.',
    ),
    { verdict: 'needs_work', corrected: 'The city wakes slowly.', issues: [] },
  )
  assert.equal(
    parseDiscussReview(
      { verdict: 'needs_work', corrected: 'The city wake slowly.' },
      'The city wake slowly.',
    ),
    null,
  )
  assert.equal(parseDiscussReview(null, 'x'), null)
})

test('unknown issue types fall back to naturalness and empty issues are dropped', () => {
  const review = parseDiscussReview(
    {
      verdict: 'needs_work',
      corrected: 'The city wakes slowly.',
      issues: [
        { type: 'spelling', quote: '', problem: '', fix: '' },
        { type: 'style', quote: 'the city', problem: '不够具体', fix: 'the old city' },
      ],
    },
    'The city wake slowly.',
  )
  assert.deepEqual(review?.issues, [
    { type: 'natural', quote: 'the city', problem: '不够具体', fix: 'the old city' },
  ])
})


test('a reply can be sent only after a clean check of the same text', () => {
  const ok: DiscussReview = { verdict: 'ok', corrected: 'It wakes slowly.', issues: [] }
  assert.equal(canSendReviewedReply(ok, 'It wakes slowly.', '  It wakes slowly.  '), true)
  assert.equal(canSendReviewedReply(ok, 'It wakes slowly.', 'It wakes faster.'), false)
  assert.equal(canSendReviewedReply({ ...ok, verdict: 'needs_work' }, 'x', 'x'), false)
  assert.equal(canSendReviewedReply(ok, 'It wakes slowly.', '   '), false)
})
