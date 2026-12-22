import { QUESTIONS_PER_BATCH } from './questionTypes'
import type { WrongAnalysis, WrongQuestion, WrongQuestionBatch } from './questionTypes'
import { asText, asTextList, isRecord, parseQuestion, readKind } from './questionParse'

function analysisFocus(value: unknown): string[] {
  return [...new Set(asTextList(value))].slice(0, 3)
}

/**
 * `analysis` is optional in the model's JSON: when the model omits it, the
 * focus points of the questions still explain what the batch is practicing.
 */
function readAnalysis(raw: unknown, questions: WrongQuestion[]): WrongAnalysis {
  const record = isRecord(raw) ? raw : {}
  const source = isRecord(record.analysis) ? record.analysis : record
  const declared = analysisFocus(source.focus)
  const questionFocus = questions.map((question) => question.focus).filter((text) => text !== '')
  // A declared diagnosis wins; the questions' focus is only the fallback when
  // the model skipped analysis (or returned a bare question array).
  const focus = [...new Set(declared.length > 0 ? declared : questionFocus)].slice(0, 3)
  return { focus, note: asText(source.note) }
}

/**
 * Takes at most one batch of valid questions. A broken question is dropped,
 * not allowed to fail the whole batch; no usable question at all throws so the
 * page can show a retry instead of an empty quiz.
 */
export function parseQuestions(raw: unknown): WrongQuestionBatch {
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw.questions)
      ? raw.questions
      : null
  if (list === null) throw new Error('模型没有返回题目列表')

  const questions: WrongQuestion[] = []
  for (const item of list) {
    if (questions.length >= QUESTIONS_PER_BATCH) break
    if (!isRecord(item)) continue
    const kind = readKind(item.kind)
    if (kind === null) continue
    const question = parseQuestion(item, kind)
    if (question !== null) questions.push(question)
  }
  if (questions.length === 0) throw new Error('模型这次没有给出可做的题，再试一次。')

  const analysis = readAnalysis(raw, questions)
  const fallback = analysis.focus[0] ?? ''
  return {
    analysis,
    questions: questions.map((question) =>
      question.focus === '' && fallback !== '' ? { ...question, focus: fallback } : question,
    ),
  }
}
