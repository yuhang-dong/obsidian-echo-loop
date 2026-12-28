import { useEffect, useRef, useState } from 'react'
import type { Config } from '../../types'
import { makeChat } from '../../platform/llm'
import { parseQuestions } from '../../core/wrongbook/questions'
import { QUESTIONS_MAX_TOKENS, questionMessages } from '../../core/wrongbook/questionPrompt'
import { QUESTIONS_PER_BATCH, isChoiceQuestion } from '../../core/wrongbook/questionTypes'
import { gradeQuestion, initialAnswer } from '../../core/wrongbook/grading'
import { translatePassed } from '../../core/wrongbook/translateGrade'
import type { TranslateFeedback } from '../../core/practice/translate'
import type { TrainingState, WrongTraining } from './trainingTypes'
import { LOADING } from './trainingTypes'
import { useWrongTranslateGrader } from './useWrongTranslateGrader'

/**
 * One card's training session: generate a batch only on entry or when the
 * learner asks for more, grade locally except translate (one model call on
 * check), and keep everything in memory. Closing the page drops the questions.
 */
export function useWrongTraining(
  cardContent: string,
  getConfig: () => Config,
  getApiKey: () => string,
): WrongTraining {
  const [state, setState] = useState<TrainingState>(LOADING)
  const [translateFeedback, setTranslateFeedback] = useState<TranslateFeedback | null>(null)
  const grader = useWrongTranslateGrader(getConfig, getApiKey)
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
    setTranslateFeedback(null)
    grader.clearError()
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
        analysis: batch.analysis,
        batch: batch.questions,
        questionIndex: 0,
        selected: null,
        input: initialAnswer(batch.questions[0]),
        checked: false,
        results: batch.questions.map(() => false),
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
      if (question === undefined || !isChoiceQuestion(question)) return previous
      if (index < 0 || index >= question.options.length) return previous
      return { ...previous, selected: index }
    })
  }

  const setInput = (value: string): void => {
    if (grader.busy) return
    if (grader.error !== '') grader.clearError()
    setState((previous) => {
      if (previous.phase !== 'question' || previous.checked) return previous
      return { ...previous, input: value }
    })
  }

  const check = (): void => {
    if (state.phase !== 'question' || state.checked || grader.busy) return
    const question = state.batch[state.questionIndex]
    if (question === undefined) return
    if (isChoiceQuestion(question)) {
      if (state.selected === null) return
    } else if (state.input.trim() === '') {
      return
    }
    const index = state.questionIndex
    if (question.kind === 'translate') {
      const answer = state.input
      void grader.check(question, answer).then((feedback) => {
        if (feedback === null || !aliveRef.current) return
        setTranslateFeedback(feedback)
        setState((previous) => {
          if (
            previous.phase !== 'question' ||
            previous.checked ||
            previous.questionIndex !== index
          ) {
            return previous
          }
          const results = [...previous.results]
          results[index] = translatePassed(feedback)
          return { ...previous, checked: true, results }
        })
      })
      return
    }
    const answer = { selected: state.selected, text: state.input }
    setState((previous) => {
      if (
        previous.phase !== 'question' ||
        previous.checked ||
        previous.questionIndex !== index
      ) {
        return previous
      }
      const results = [...previous.results]
      results[index] = gradeQuestion(question, answer)
      return { ...previous, checked: true, results }
    })
  }

  const next = (): void => {
    if (state.phase !== 'question' || !state.checked) return
    setTranslateFeedback(null)
    grader.clearError()
    setState((previous) => {
      if (previous.phase !== 'question' || !previous.checked) return previous
      if (previous.questionIndex + 1 < previous.batch.length) {
        const nextQuestion = previous.batch[previous.questionIndex + 1]
        return {
          ...previous,
          questionIndex: previous.questionIndex + 1,
          selected: null,
          input: nextQuestion === undefined ? '' : initialAnswer(nextQuestion),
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
    setInput,
    check,
    next,
    checking: grader.busy,
    checkError: grader.error,
    translateFeedback,
  }
}
