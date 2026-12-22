import test from 'node:test'
import assert from 'node:assert/strict'
import { translateGradeMessages, translatePassed } from './translateGrade'
import type { TranslateQuestion } from './questionTypes'

const question: TranslateQuestion = {
  kind: 'translate',
  prompt: '把下面的中文翻译成英文，必须用到 for that',
  stem: '这些方面有很多应用。',
  explanation: '',
  focus: 'for that',
  reference: 'There are lots of apps for that.',
  mustUse: ['for that'],
  answers: ['There are lots of apps for that.', 'There are plenty of apps for that.'],
}

test('the grading prompt names the Chinese, reference, required phrases and attempt', () => {
  const [system, user] = translateGradeMessages(question, 'There are many apps for that.')
  assert.match(system?.content ?? '', /必须用到的表达/)
  assert.match(system?.content ?? '', /没用上或用法错误就算 needs_work/)
  assert.match(system?.content ?? '', /不要求和参考答案逐字一致/)
  const content = user?.content ?? ''
  assert.match(content, /这些方面有很多应用。/)
  assert.match(content, /There are lots of apps for that\./)
  assert.match(content, /必须用到的表达：for that/)
  assert.match(content, /其他可接受写法：There are plenty of apps for that\./)
  assert.match(content, /学生写的：There are many apps for that\./)
})

test('a missing must-use list is left out instead of becoming an empty requirement', () => {
  const [, user] = translateGradeMessages({ ...question, mustUse: [] }, 'No target.')
  assert.doesNotMatch(user?.content ?? '', /必须用到的表达/)
})

test('only a pass verdict counts as correct', () => {
  assert.equal(
    translatePassed({ verdict: 'pass', summary: '', issues: [], corrected: '' }),
    true,
  )
  assert.equal(
    translatePassed({ verdict: 'needs_work', summary: '缺 for that', issues: [], corrected: '' }),
    false,
  )
})
