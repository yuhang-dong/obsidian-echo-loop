import * as React from 'react'
import type { WrongAnalysis } from '../../core/wrongbook/questionTypes'

interface Props {
  analysis: WrongAnalysis
}

/** Shows what the model diagnosed before/after a batch, e.g. "for that". */
export function WrongAnalysisNote({ analysis }: Props) {
  if (analysis.note === '' && analysis.focus.length === 0) return null
  return (
    <div className="el-learn-analysis">
      <p className="el-learn-analysis__label">诊断</p>
      {analysis.note !== '' && <p className="el-learn-analysis__note">{analysis.note}</p>}
      {analysis.focus.length > 0 && (
        <div className="el-learn-analysis__focus">
          {analysis.focus.map((point) => (
            <span key={point} className="el-chip">
              {point}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
