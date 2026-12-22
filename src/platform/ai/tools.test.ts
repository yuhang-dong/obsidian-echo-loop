import test from 'node:test'
import assert from 'node:assert/strict'
import { suggestKnowledgeCard } from './tools'

test('the proposal tool description invites vocabulary cards too', () => {
  const description =
    typeof suggestKnowledgeCard.description === 'string' ? suggestKnowledgeCard.description : ''
  assert.match(description, /生词/)
  assert.match(description, /短语/)
  assert.match(description, /不要因为只是问一个词就不调用/)
  assert.match(description, /多次调用/)
  assert.match(description, /每条一张卡/)
  assert.doesNotMatch(description, /最多一张/)
})
