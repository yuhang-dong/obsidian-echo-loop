import type { Config, Lesson } from '../../types'
import { makeChat, makeTextChat } from '../../platform/llm'
import {
  DISCUSSION_MAX_TOKENS,
  DISCUSSION_REVIEW_MAX_TOKENS,
  discussReviewMessages,
  discussionMessages,
  parseDiscussReview,
} from '../../core/practice/discussion'
import type { DiscussReview, DiscussTurn } from '../../core/practice/discussion'

type Article = Pick<Lesson, 'title' | 'sentences'>

/** The next chat message: short, conversational, and never a correction. */
export async function requestDiscussionTurn(
  lesson: Article,
  history: DiscussTurn[],
  getConfig: () => Config,
  getApiKey: () => string,
): Promise<string> {
  const chat = makeTextChat(getApiKey(), getConfig())
  const reply = await chat(discussionMessages(lesson, history), {
    maxTokens: DISCUSSION_MAX_TOKENS,
    temperature: 0.8,
  })
  const text = reply.trim()
  if (text === '') throw new Error('小EI 这次没有回复，再试一次。')
  return text
}

/** The independent sidecar: grades one reply and never writes chat text. */
export async function requestReplyReview(
  lesson: Article,
  history: DiscussTurn[],
  reply: string,
  getConfig: () => Config,
  getApiKey: () => string,
): Promise<DiscussReview> {
  const chat = makeChat(getApiKey(), getConfig())
  const raw = await chat<unknown>(
    discussReviewMessages(lesson, history, reply),
    { maxTokens: DISCUSSION_REVIEW_MAX_TOKENS },
  )
  const review = parseDiscussReview(raw, reply)
  if (review === null) throw new Error('这次没检查出结果，再试一次。')
  return review
}
