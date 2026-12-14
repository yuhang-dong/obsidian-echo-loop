import { useEffect, useRef, useState } from 'react'
import type { Config } from '../../types'
import { makeChat } from '../../platform/llm'
import {
  QUESTIONS_MAX_TOKENS,
  QUESTIONS_PER_BATCH,
  parseQuestions,
  questionMessages,
} from '../../core/wrongbook/questions'
import type { WrongQuestion } from '../../core/wrongbook/questions'

type Phase = 'loading' | 'error' | 'question' | 'batchEnd'

interface TrainingState {
  phase: Phase
  batch: WrongQuestion[]
  questionIndex: number
  selected: number | null
  checked: boolean
  results: boolean[]
  error: string
}

const LOADING: TrainingState = {
  phase: 'loading',
  batch: [],
  questionIndex: 0,
  selected: null,
  checked: false,
  results: [],
  error: '',
}

export interface WrongTraining {
  phase: Phase
  batch: WrongQuestion[]
  question: WrongQuestion | null
  questionIndex: number
  total: number
  selected: number | null
  checked: boolean
  results: boolean[]
  correctCount: number
  error: string
  retry: () => void
  more: () => void
  select: (index: number) => void
  check: () => void
  next: () => void
}

/**
 * One card's training session: generate a batch only on entry or when the
 * learner asks for more, then keep answers and grading local. Nothing here is
 * persisted; closing the page drops the questions.
 */
export function useWrongTraining(
  cardContent: string,
  getConfig: () => Config,
  getApiKey: () => string,
): WrongTraining {
  const [state, setState] = useState<TrainingState>(LOADING)
  const contentRef = useRef(cardContent)
  contentRef.current = cardContent
  const getConfigRef = useRef(getConfig)
  getConfigRef.current = getConfig
  const getKeyRef = useRef(getApiKey)
  getKeyRef.current = getApiKey
  const aliveRef = useRef(true)
  const runRef = useRef(0)
  const busyRef = useRef(false)

  const generate = async (): Promise<void> => {
    if (busyRef.current) return
    busyRef.current = true
    const run = ++runRef.current
    setState(LOADING)
    try {
      const chat = makeChat(getKeyRef.current(), getConfigRef.current())
      const raw = await chat<unknown>(
        questionMessages(contentRef.current, QUESTIONS_PER_BATCH),
        { maxTokens: QUESTIONS_MAX_TOKENS },
      )
      const batch = parseQuestions(raw)
      if (!aliveRef.current || run !== runRef.current) return
      setState({
        phase: 'question',
        batch,
        questionIndex: 0,
        selected: null,
        checked: false,
        results: batch.map(() => false),
        error: '',
      })
    } catch (failure) {
      if (!aliveRef.current || run !== runRef.current) return
      setState({
        ...LOADING,
        phase: 'error',
        error: failure instanceof Error ? failure.message : String(failure),
      })
    } finally {
      if (run === runRef.current) busyRef.current = false
    }
  }

  useEffect(() => {
    aliveRef.current = true
    void generate()
    return () => {
      aliveRef.current = false
      runRef.current += 1
    }
    // The initial batch belongs to this mounted card; retries call generate.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- generate reads the latest refs and must run once per mounted card.
  }, [])

  const select = (index: number): void => {
    setState((previous) => {
      if (previous.phase !== 'question' || previous.checked) return previous
      const question = previous.batch[previous.questionIndex]
      if (question === undefined || index < 0 || index >= question.options.length) return previous
      return { ...previous, selected: index }
    })
  }

  const check = (): void => {
    setState((previous) => {
      if (previous.phase !== 'question' || previous.checked || previous.selected === null) {
        return previous
      }
      const question = previous.batch[previous.questionIndex]
      if (question === undefined) return previous
      const results = [...previous.results]
      results[previous.questionIndex] = previous.selected === question.answer
      return { ...previous, checked: true, results }
    })
  }

  const next = (): void => {
    setState((previous) => {
      if (previous.phase !== 'question' || !previous.checked) return previous
      if (previous.questionIndex + 1 < previous.batch.length) {
        return {
          ...previous,
          questionIndex: previous.questionIndex + 1,
          selected: null,
          checked: false,
        }
      }
      return { ...previous, phase: 'batchEnd' }
    })
  }

  const question = state.batch[state.questionIndex] ?? null
  return {
    ...state,
    question,
    total: state.batch.length,
    correctCount: state.results.filter(Boolean).length,
    retry: () => void generate(),
    more: () => void generate(),
    select,
    check,
    next,
  }
}
