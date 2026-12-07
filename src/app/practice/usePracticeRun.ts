import { useRef, useState } from 'react'
import type { Lesson, PracticeKind, PracticeRun } from '../../types'
import type { Store } from '../../platform/store'
import { createRunId, scriptSignature } from '../../core/practice/runs'

export interface PracticeRunControl {
  runId: string
  /** A run write failed; practice continues, but resume may be stale. */
  failed: boolean
  /** Save "next sentence to present" after a sentence is checked or revealed. */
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
    const clamped = Math.min(Math.max(cursor, 0), lesson.sentences.length)
    persist({ ...run.current, cursor: clamped, updatedAt: new Date().toISOString() })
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
      await store.savePracticeRun(completed)
    } catch {
      setFailed(true)
    }
  }

  return { runId: initial.id, failed, advance, finish, flush }
}
