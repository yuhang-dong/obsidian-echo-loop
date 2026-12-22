import type { ChatMessage } from '../llm'
import type { TranslateFeedback } from '../practice/translate'
import type { TranslateQuestion } from './questionTypes'

export const TRANSLATE_GRADE_MAX_TOKENS = 900

/**
 * Wrongbook translation questions carry a `mustUse` expression; unlike the
 * lesson's 中译英, that expression is part of the answer, so the grader has to
 * check it explicitly instead of only judging grammar and meaning.
 */
const SYSTEM = [
  '你是 Echo Loop 错题本里中译英题的批改老师。学生看到一句中文，要写成英文；这道题还有必须用到的表达。',
  '批改三件事：',
  '1. 语法：时态、主谓一致、冠词、单复数、介词、搭配、拼写、语序。',
  '2. 意思：中文里的信息点有没有漏译、错译或含糊。',
  '3. 必须用到的表达：每个表达是否出现、用得对不对；没用上或用法错误就算 needs_work，即使句子语法没问题。',
  '不要求和参考答案逐字一致：句式、用词、语序不同都不算错，只要能自然表达且用上必须用到的表达。',
  '参考写法只是其中一种写法，不是标准答案。',
  '问题要具体：指出学生原句里的哪一段，说明问题，再说怎么改。不要评价学生的水平。',
  'corrected 是学生句子上的最小修改，不要整句换成参考写法；没什么可改就原样返回。',
  '只输出 JSON，不要任何解释或代码块：',
  '{"verdict":"pass 或 needs_work","summary":"一句话总评","issues":[{"type":"grammar 或 meaning","quote":"学生原句里的片段","problem":"问题","fix":"怎么改"}],"corrected":"最小修改后的句子"}',
  'issues 为空且没有语法、意思、必须用到表达的问题时 verdict 才是 pass；只要有一条 issues，verdict 必须是 needs_work。',
].join('\n')

/** The user turn: Chinese prompt, reference, required expressions, attempt. */
export function translateGradeMessages(
  question: TranslateQuestion,
  answer: string,
): ChatMessage[] {
  const reference = question.reference || question.answers[0] || ''
  const alternatives = question.answers.filter((accepted) => accepted !== reference)
  const lines = [
    `中文：${question.stem}`,
    `一种参考写法（不是标准答案）：${reference}`,
  ]
  if (question.mustUse.length > 0) {
    lines.push(`必须用到的表达：${question.mustUse.join('、')}`)
  }
  if (alternatives.length > 0) {
    lines.push(`其他可接受写法：${alternatives.join(' / ')}`)
  }
  lines.push(`学生写的：${answer}`)
  return [
    { role: 'system', content: SYSTEM },
    { role: 'user', content: lines.join('\n') },
  ]
}

/** Pass only when the model left no problem at all. */
export function translatePassed(feedback: TranslateFeedback): boolean {
  return feedback.verdict === 'pass'
}
