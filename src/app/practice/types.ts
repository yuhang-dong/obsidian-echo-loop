import type { Config, Lesson, PracticeRun } from '../../types'
import type { Store } from '../../platform/store'
import type { PracticeDefinition } from '../../core/practice/catalog'

/** Contract every practice runner implements; add an entry in registry.ts. */
export interface PracticeRunnerProps {
  lesson: Lesson
  store: Store
  getConfig: () => Config
  practice: PracticeDefinition
  /** Existing unfinished run when the learner chose "继续". */
  resume: PracticeRun | null
  onBack: () => void
}
