/** Kinds of training question the wrongbook can ask; translate is graded by AI. */
export type WrongQuestionKind =
  | 'choice'
  | 'listening'
  | 'fill'
  | 'translate'
  | 'correct'
  | 'dictation'

/** One batch is generated per request; the batch size is part of the prompt. */
export const QUESTIONS_PER_BATCH = 3

interface QuestionBase {
  kind: WrongQuestionKind
  /** Short Chinese instruction shown above the question. */
  prompt: string
  /** Main text; listening and dictation usually leave it empty. */
  stem: string
  explanation: string
  /** Mistake point this question targets, e.g. "for that". */
  focus: string
}

export interface ChoiceQuestion extends QuestionBase {
  kind: 'choice' | 'listening'
  options: string[]
  /** Zero-based index into `options`. */
  answer: number
  /** English sentence to synthesize for listening; empty for choice. */
  audioText: string
}

export interface FillQuestion extends QuestionBase {
  kind: 'fill'
  /** Accepted ways to fill the blank, compared ignoring case and punctuation. */
  answers: string[]
}

export interface TranslateQuestion extends QuestionBase {
  kind: 'translate'
  reference: string
  /** Phrases the answer must contain; the mistake point being practiced. */
  mustUse: string[]
  /** Full accepted sentences; may be empty when `mustUse` drives the grade. */
  answers: string[]
}

export interface CorrectQuestion extends QuestionBase {
  kind: 'correct'
  /** Accepted corrected sentences. */
  answers: string[]
}

export interface DictationQuestion extends QuestionBase {
  kind: 'dictation'
  audioText: string
  answers: string[]
}

export type WrongQuestion =
  | ChoiceQuestion
  | FillQuestion
  | TranslateQuestion
  | CorrectQuestion
  | DictationQuestion

/** The model's diagnosis of the card, shown before the batch result. */
export interface WrongAnalysis {
  /** Mistake points, written as the English the learner should produce. */
  focus: string[]
  /** One Chinese sentence explaining what went wrong. */
  note: string
}

export interface WrongQuestionBatch {
  analysis: WrongAnalysis
  questions: WrongQuestion[]
}

export function isChoiceQuestion(question: WrongQuestion): question is ChoiceQuestion {
  return question.kind === 'choice' || question.kind === 'listening'
}

export function isTextQuestion(
  question: WrongQuestion,
): question is Exclude<WrongQuestion, ChoiceQuestion> {
  return !isChoiceQuestion(question)
}
