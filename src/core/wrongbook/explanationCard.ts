import { questionAnswers } from './grading'
import type { WrongQuestion } from './questionTypes'

/**
 * The explanation shown after a training question can be saved as its own
 * card. It carries the question context and the one targeted point, so a
 * later training batch can turn the explanation back into focused practice.
 */
export function explanationCardText(question: WrongQuestion): string {
  const explanation = question.explanation.trim()
  if (explanation === '') return ''

  const lines = ['**错题解析**', '', question.prompt]
  const context =
    question.kind === 'listening' || question.kind === 'dictation'
      ? question.audioText
      : question.stem
  if (context.trim() !== '') lines.push('', context)

  const answers = questionAnswers(question)
  if (answers.length > 0) lines.push('', `- 答案：${answers.join(' / ')}`)
  if (question.focus.trim() !== '') lines.push(`- 考点：${question.focus.trim()}`)
  lines.push('', '**解析**', explanation)
  return lines.join('\n')
}
