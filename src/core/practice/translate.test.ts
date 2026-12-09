import test from 'node:test'
import assert from 'node:assert/strict'
import { parseFeedback, reviewMessages } from './translate'

test('a clean pass needs no issues', () => {
  const feedback = parseFeedback({ verdict: 'pass', summary: '意思完整。', issues: [] })
  assert.equal(feedback?.verdict, 'pass')
  assert.equal(feedback?.summary, '意思完整。')
  assert.deepEqual(feedback?.issues, [])
})

test('a pass that still lists problems is downgraded', () => {
  const feedback = parseFeedback({
    verdict: 'pass',
    issues: [{ type: 'grammar', quote: 'he walk', problem: '主谓一致', fix: 'he walks' }],
  })
  assert.equal(feedback?.verdict, 'needs_work')
  assert.equal(feedback?.issues.length, 1)
})

test('keeps a minimal correction and drops empty issue entries', () => {
  const feedback = parseFeedback({
    verdict: 'needs_work',
    summary: '漏了时间。',
    issues: [
      { type: 'meaning', quote: 'yesterday', problem: '漏译时间', fix: '加 yesterday' },
      { type: 'grammar', quote: '', problem: '', fix: '' },
      'nonsense',
    ],
    corrected: 'He walked to school yesterday.',
  })
  assert.equal(feedback?.issues.length, 1)
  assert.equal(feedback?.issues[0]?.type, 'meaning')
  assert.equal(feedback?.corrected, 'He walked to school yesterday.')
})

test('an unknown issue type is read as grammar rather than dropped', () => {
  const feedback = parseFeedback({
    verdict: 'needs_work',
    issues: [{ type: 'spelling', problem: '拼写', fix: 'schools' }],
  })
  assert.equal(feedback?.issues[0]?.type, 'grammar')
})

test('needs_work with nothing usable is not a result', () => {
  assert.equal(parseFeedback({ verdict: 'needs_work', issues: [] }), null)
  assert.equal(parseFeedback('nonsense'), null)
  assert.equal(parseFeedback(null), null)
})

test('the prompt names the Chinese, the reference and the attempt', () => {
  const [, user] = reviewMessages('他走路去学校。', 'He walks to school.', 'He walk to school.')
  assert.match(user?.content ?? '', /他走路去学校。/)
  assert.match(user?.content ?? '', /He walks to school\./)
  assert.match(user?.content ?? '', /He walk to school\./)
})

test('the system prompt forbids matching the reference wording', () => {
  const [system] = reviewMessages('中文', 'English', 'attempt')
  assert.match(system?.content ?? '', /不要求和参考答案逐字一致/)
  assert.match(system?.content ?? '', /needs_work/)
})
