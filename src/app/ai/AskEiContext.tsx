import * as React from 'react'
import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import type { AskFeedbackContext } from '../../core/practice/askContext'

export type AskAbout = (context: AskFeedbackContext) => void

export interface AskEiApi {
  /** Open the panel on one check, without sending anything. */
  askAbout: AskAbout
  /**
   * Start a new thread: drop the quote and the conversation. The page calls it
   * when the learner moves to another sentence, because the old answers belong
   * to the sentence that is no longer on screen.
   */
  reset: () => void
}

const NOOP: AskEiApi = { askAbout: () => undefined, reset: () => undefined }

const AskEiContext = createContext<AskEiApi>(NOOP)

/**
 * Lets a page hand one check to 小EI without importing the panel or knowing
 * where it is mounted. Pages call `useAskEi()`; only `App` provides it.
 */
export function AskEiProvider({ value, children }: { value: AskEiApi; children: ReactNode }) {
  return <AskEiContext.Provider value={value}>{children}</AskEiContext.Provider>
}

export function useAskEi(): AskEiApi {
  return useContext(AskEiContext)
}
