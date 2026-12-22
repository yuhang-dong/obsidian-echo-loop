import type { TranslateFeedback } from '../../core/practice/translate'
import type { WrongAnalysis, WrongQuestion } from '../../core/wrongbook/questionTypes'

export type TrainingPhase = 'loading' | 'error' | 'question' | 'batchEnd'

export interface TrainingState {
  phase: TrainingPhase
  analysis: WrongAnalysis
  batch: WrongQuestion[]
  questionIndex: number
  selected: number | null
  input: string
  checked: boolean
  results: boolean[]
  error: string
}

export const EMPTY_ANALYSIS: WrongAnalysis = { focus: [], note: '' }

export const LOADING: TrainingState = {
  phase: 'loading',
  analysis: EMPTY_ANALYSIS,
  batch: [],
  questionIndex: 0,
  selected: null,
  input: '',
  checked: false,
  results: [],
  error: '',
}

export interface WrongTraining {
  phase: TrainingPhase
  analysis: WrongAnalysis
  batch: WrongQuestion[]
  question: WrongQuestion | null
  questionIndex: number
  total: number
  selected: number | null
  input: string
  checked: boolean
  results: boolean[]
  correctCount: number
  error: string
  /** True while the model is grading a translate answer. */
  checking: boolean
  /** Grading failure for translate; generation failures live in `error`. */
  checkError: string
  translateFeedback: TranslateFeedback | null
  retry: () => void
  more: () => void
  select: (index: number) => void
  setInput: (value: string) => void
  check: () => void
  next: () => void
}


