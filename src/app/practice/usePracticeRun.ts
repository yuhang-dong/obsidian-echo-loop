import { useRef, useState } from 'react'
import type { Lesson, PracticeKind, PracticeRun } from '../../types'
import type { Store } from '../../platform/store'
import { createRunId, scriptSignature } from '../../core/practice/runs'

export interface PracticeRunControl {
  runId: string
  /** A run write failed; practice continues, but resume may be stale. */
  failed: boolean
  /** Save the next cursor; reaching the last sentence also completes the pass. */
  advance: (cursor: number) => void
  /** Flush then mark the run completed. */
  finish: () => Promise<void>
  /** Flush pending cursor writes before leaving mid-run. */
  flush: () => Promise<void>
}

function startRun(lesson: Lesson, kind: PracticeKind, resume: PracticeRun | null): PracticeRun {
  const now = new Date().toISOString()
  if (resume !== null) return { ...resume, updatedAt: now }
  return {
    id: createRunId(),
    lessonId: lesson.id,
    kind,
    script: scriptSignature(lesson.sentences),
    cursor: 0,
    startedAt: now,
    updatedAt: now,
  }
}

/**
 * Persists the resume cursor. Writes are queued so a slow vault cannot apply
 * an older cursor after a newer one; a failed write only disables resume, it
 * never interrupts the practice.
 */
export function usePracticeRun(input: {
  store: Store
  lesson: Lesson
  kind: PracticeKind
  resume: PracticeRun | null
}): PracticeRunControl {
  const { store, lesson, kind, resume } = input
  const [initial] = useState(() => startRun(lesson, kind, resume))
  const run = useRef<PracticeRun>(initial)
  const queue = useRef<Promise<void>>(Promise.resolve())
  const [failed, setFailed] = useState(false)

  const persist = (next: PracticeRun): void => {
    run.current = next
    queue.current = queue.current
      .then(() => store.savePracticeRun(next))
      .catch(() => {
        setFailed(true)
      })
  }

  const advance = (cursor: number): void => {
    const total = lesson.sentences.length
    const clamped = Math.min(Math.max(cursor, 0), total)
    const now = new Date().toISOString()
    if (clamped >= total) {
      // Reaching the last sentence completes the pass; the 完成 button only
      // returns to the lesson. Counting here also covers leaving right away.
      const completed: PracticeRun = {
        ...run.current,
        cursor: total,
        updatedAt: now,
        completedAt: now,
      }
      run.current = completed
      queue.current = queue.current
        .then(() => store.completePracticeRun(completed))
        .catch(() => setFailed(true))
      return
    }
    persist({ ...run.current, cursor: clamped, updatedAt: now })
  }

  const flush = async (): Promise<void> => {
    await queue.current
  }

  const finish = async (): Promise<void> => {
    await queue.current
    const now = new Date().toISOString()
    const completed: PracticeRun = {
      ...run.current,
      cursor: lesson.sentences.length,
      updatedAt: now,
      completedAt: now,
    }
    run.current = completed
    try {
      await store.completePracticeRun(completed)
    } catch {
      setFailed(true)
    }
  }

  return { runId: initial.id, failed, advance, finish, flush }
}
