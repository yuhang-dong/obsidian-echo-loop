import { useEffect, useState } from 'react'
import type { Lesson, PracticeState } from '../../types'
import type { Store } from '../../platform/store'
import { practiceOptions } from '../../core/practice/catalog'
import { summarizePractice } from '../../core/practice/progress'
import type { PracticeProgress } from '../../core/practice/progress'

export interface PracticeProgressState {
  /** One summary per practice option, or null while loading. */
  summaries: PracticeProgress[] | null
  /** Runs and completed-pass counts, or null while loading. */
  state: PracticeState | null
  failed: boolean
}

/** Loads the shared attempt log once and derives each practice's progress. */
export function usePracticeProgress(store: Store, lesson: Lesson): PracticeProgressState {
  const [summaries, setSummaries] = useState<PracticeProgress[] | null>(null)
  const [state, setState] = useState<PracticeState | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    setSummaries(null)
    setState(null)
    setFailed(false)
    void Promise.all([store.loadAttempts(lesson.id), store.loadPracticeState(lesson.id)])
      .then(([attempts, loadedState]) => {
        if (cancelled) return
        setSummaries(
          practiceOptions(lesson).map(({ definition }) =>
            summarizePractice(definition.kind, attempts, definition.indices(lesson)),
          ),
        )
        setState(loadedState)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [store, lesson])

  return { summaries, state, failed }
}
