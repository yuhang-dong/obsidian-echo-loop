import * as React from 'react'
import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import type { AskFeedbackContext } from '../../core/practice/askContext'

export type AskAbout = (context: AskFeedbackContext) => void

const AskEiContext = createContext<AskAbout>(() => undefined)

/**
 * Lets a page hand one check to 小EI without importing the panel or knowing
 * where it is mounted. Pages call `useAskEi()`; only `App` provides it.
 */
export function AskEiProvider({ askAbout, children }: { askAbout: AskAbout; children: ReactNode }) {
  return <AskEiContext.Provider value={askAbout}>{children}</AskEiContext.Provider>
}

export function useAskEi(): AskAbout {
  return useContext(AskEiContext)
}
