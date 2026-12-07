import { useEffect, useState } from 'react'
import type { Lesson, PracticeRuns } from '../../types'
import type { Store } from '../../platform/store'
import { practiceOptions } from '../../core/practice/catalog'
import { summarizePractice } from '../../core/practice/progress'
import type { PracticeProgress } from '../../core/practice/progress'

export interface PracticeProgressState {
  /** One summary per practice option, or null while loading. */
  summaries: PracticeProgress[] | null
  /** Latest run per practice kind, used to offer "继续". */
  runs: PracticeRuns | null
  failed: boolean
}

/** Loads the shared attempt log once and derives each practice's progress. */
export function usePracticeProgress(store: Store, lesson: Lesson): PracticeProgressState {
  const [summaries, setSummaries] = useState<PracticeProgress[] | null>(null)
  const [runs, setRuns] = useState<PracticeRuns | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    setSummaries(null)
    setRuns(null)
    setFailed(false)
    void Promise.all([store.loadAttempts(lesson.id), store.loadPracticeRuns(lesson.id)])
      .then(([attempts, loadedRuns]) => {
        if (cancelled) return
        setSummaries(
          practiceOptions(lesson).map(({ definition }) =>
            summarizePractice(definition.kind, attempts, lesson.sentences.length),
          ),
        )
        setRuns(loadedRuns)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [store, lesson])

  return { summaries, runs, failed }
}
