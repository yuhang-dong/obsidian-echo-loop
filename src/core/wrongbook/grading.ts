import { isChoiceQuestion } from './questionTypes'
import type { TranslateQuestion, WrongQuestion } from './questionTypes'

/** Translation is graded by the model; every other kind is graded locally. */
export type LocalWrongQuestion = Exclude<WrongQuestion, TranslateQuestion>

export interface GivenAnswer {
  /** Chosen option for choice/listening; null when the question is textual. */
  selected: number | null
  /** Typed answer for fill/correct/dictation; empty otherwise. */
  text: string
}

/**
 * Case, punctuation, curly quotes and extra whitespace are not what these
 * questions test. Apostrophes are dropped so "don't" and "dont" compare equal;
 * the model supplies accepted variants for the rest.
 */
export function normalizeAnswer(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/'/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * The correction question starts with the wrong sentence already in the
 * editor, so the learner edits it instead of retyping the whole thing.
 */
export function initialAnswer(question: WrongQuestion): string {
  return question.kind === 'correct' ? question.stem : ''
}

/** Local grading: no extra model request is made after the learner checks. */
export function gradeQuestion(question: LocalWrongQuestion, answer: GivenAnswer): boolean {
  if (isChoiceQuestion(question)) {
    return answer.selected !== null && answer.selected === question.answer
  }
  const input = normalizeAnswer(answer.text)
  if (input === '') return false
  return question.answers.some((accepted) => normalizeAnswer(accepted) === input)
}

/** The answer shown after checking, one entry per acceptable form. */
export function questionAnswers(question: WrongQuestion): string[] {
  if (isChoiceQuestion(question)) {
    const option = question.options[question.answer] ?? ''
    return [`${String.fromCharCode(65 + question.answer)}. ${option}`]
  }
  if (question.kind === 'translate' && question.reference !== '') return [question.reference]
  return question.answers
}
