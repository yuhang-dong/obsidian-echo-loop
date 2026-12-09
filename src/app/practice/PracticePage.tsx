import * as React from 'react'
import type { Config, Lesson, PracticeKind, PracticeRun } from '../../types'
import type { Store } from '../../platform/store'
import { practiceDefinition } from '../../core/practice/catalog'
import { PRACTICE_RUNNERS } from './registry'
import { PracticeLayout } from './PracticeLayout'

interface Props {
  store: Store
  getConfig: () => Config
  getApiKey: () => string
  hasApiKey: boolean
  openSettings: () => void
  lesson: Lesson
  kind: PracticeKind
  resume?: PracticeRun
  onBack: () => void
}

/** Resolves a practice kind to its runner; blocked content never starts one. */
export function PracticePage({
  store,
  getConfig,
  getApiKey,
  hasApiKey,
  openSettings,
  lesson,
  kind,
  resume,
  onBack,
}: Props) {
  const practice = practiceDefinition(kind)
  const blocked = practice.blockedBy(lesson)
  if (blocked !== null) {
    return (
      <PracticeLayout practice={practice} onBack={onBack}>
        <div className="el-empty">
          <p>{blocked}。</p>
        </div>
      </PracticeLayout>
    )
  }

  const Runner = PRACTICE_RUNNERS[kind]
  return (
    <Runner
      lesson={lesson}
      store={store}
      getConfig={getConfig}
      getApiKey={getApiKey}
      hasApiKey={hasApiKey}
      openSettings={openSettings}
      practice={practice}
      resume={resume ?? null}
      onBack={onBack}
    />
  )
}
