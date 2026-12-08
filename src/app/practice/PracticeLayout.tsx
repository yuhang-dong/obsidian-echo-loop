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
    <div className="el-page el-page--practice">
      <header className="el-topbar el-practice-bar">
        <button type="button" className="el-btn el-btn--ghost" onClick={onBack}>
          ← 课程内容
        </button>
        <div className="el-progress el-practice-bar__status" aria-live="polite">
          <span className="el-practice-bar__name">{practice.label}</span>
          {status !== undefined && <span className="el-practice-bar__step">{status}</span>}
        </div>
      </header>
      {children}
    </div>
  )
}
