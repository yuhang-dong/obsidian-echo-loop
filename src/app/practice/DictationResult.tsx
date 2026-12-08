import * as React from 'react'
import type { Sentence } from '../../types'
import type { DictationOutcome } from './dictationState'

interface Props {
  sentence: Sentence
  result: DictationOutcome | null
  checks: number
  /** The input changed after this result was scored. */
  stale: boolean
}

function tone(accuracy: number): 'good' | 'close' | 'low' {
  if (accuracy >= 0.9) return 'good'
  if (accuracy >= 0.6) return 'close'
  return 'low'
}

/** The scored answer key and word diff after checking or revealing. */
export function DictationResult({ sentence, result, checks, stale }: Props) {
  const accuracy = result === null ? null : Math.round(result.accuracy * 100)
  return (
    <div className="el-result" role="status" aria-live="polite">
      <div className="el-result__head">
        {result === null || accuracy === null ? (
          <p className="el-result__label">已显示答案</p>
        ) : (
          <p className={`el-score el-score--${tone(result.accuracy)}`}>{accuracy}%</p>
        )}
        <span className="el-result__meta">
          {result === null ? '这次直接看了答案' : `第 ${checks} 次检查`}
          {stale ? ' · 已修改，再检查一次' : ''}
        </span>
      </div>
      <p className="el-result__key">{sentence.en}</p>
      {sentence.zh !== '' && <p className="el-meta">{sentence.zh}</p>}
      {result !== null && (
        <>
          <p className="el-diff">
            {result.ops.map((op, i) => (
              <span key={`${op.type}-${i}`} className={`el-op el-op--${op.type}`}>
                {op.type === 'equal'
                  ? op.text
                  : op.type === 'missing'
                    ? `[${op.text}]`
                    : `~${op.text}~`}
              </span>
            ))}
          </p>
          <p className="el-result__legend">方括号是漏写的词，删除线是多写的词。</p>
        </>
      )}
    </div>
  )
}
