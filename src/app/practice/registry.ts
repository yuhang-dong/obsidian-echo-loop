import type { ComponentType } from 'react'
import type { PracticeKind } from '../../types'
import { DictationRunner } from './DictationRunner'
import { TranslateRunner } from './TranslateRunner'
import type { PracticeRunnerProps } from './types'

/**
 * `Record<PracticeKind, …>` is the guard: adding a practice kind without a
 * runner is a type error, not a runtime dead end.
 */
export const PRACTICE_RUNNERS: Record<PracticeKind, ComponentType<PracticeRunnerProps>> = {
  dictation: DictationRunner,
  translate: TranslateRunner,
}
