import * as React from 'react'
import type { ReactNode } from 'react'
import type { PracticeDefinition } from '../../core/practice/catalog'

interface Props {
  practice: PracticeDefinition
  /** Runner-specific progress, e.g. sentence 3 of 12. */
  status?: string
  onBack: () => void
  children: ReactNode
}

/** Shared chrome: leaving the practice and naming which mode is running. */
export function PracticeLayout({ practice, status, onBack, children }: Props) {
  return (
    <div className="el-page">
      <header className="el-topbar">
        <button type="button" className="el-btn el-btn--ghost" onClick={onBack}>
          ← 课程内容
        </button>
        <div className="el-progress" aria-live="polite">
          {practice.label}
          {status !== undefined ? ` · ${status}` : ''}
        </div>
      </header>
      {children}
    </div>
  )
}
