import { useCallback, useRef, useState } from 'react'
import type { Config } from '../../types'
import { makeChat } from '../../platform/llm'
import {
  TRANSLATE_MAX_TOKENS,
  parseFeedback,
  reviewMessages,
} from '../../core/practice/translate'
import type { TranslateFeedback } from '../../core/practice/translate'

export interface TranslateCheck {
  busy: boolean
  /** Last failure, already worded for the learner. */
  error: string
  clearError: () => void
  /** Returns null when the request failed; the error is in `error`. */
  check: (input: { zh: string; en: string; answer: string }) => Promise<TranslateFeedback | null>
}

/**
 * One model call per check. The call is not retried automatically: a retry is
 * a paid request, and the learner can simply press the button again.
 */
export function useTranslateCheck(
  getConfig: () => Config,
  getApiKey: () => string,
): TranslateCheck {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const running = useRef(false)

  const clearError = useCallback(() => setError(''), [])

  const check = useCallback(
    async (input: { zh: string; en: string; answer: string }): Promise<TranslateFeedback | null> => {
      if (running.current) return null
      running.current = true
      setBusy(true)
      setError('')
      try {
        const chat = makeChat(getApiKey(), getConfig())
        const raw = await chat<unknown>(reviewMessages(input.zh, input.en, input.answer), {
          maxTokens: TRANSLATE_MAX_TOKENS,
        })
        const feedback = parseFeedback(raw)
        if (feedback === null) throw new Error('模型这次没有给出可读的批改，再检查一次。')
        return feedback
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : String(failure))
        return null
      } finally {
        running.current = false
        setBusy(false)
      }
    },
    [getApiKey, getConfig],
  )

  return { busy, error, clearError, check }
}
