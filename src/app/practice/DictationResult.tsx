import * as React from 'react'
import type { DiffOp, Sentence } from '../../types'

interface Props {
  sentence: Sentence
  result: { ops: DiffOp[]; accuracy: number } | null
}

/** The scored answer key and word diff after checking or revealing. */
export function DictationResult({ sentence, result }: Props) {
  return (
    <div className="el-result" role="status" aria-live="polite">
      {result !== null ? (
        <p className="el-score">{Math.round(result.accuracy * 100)}%</p>
      ) : (
        <p className="el-result__label">已显示答案</p>
      )}
      <p className="el-result__key">{sentence.en}</p>
      {sentence.zh !== '' && <p className="el-meta">{sentence.zh}</p>}
      {result !== null && (
        <p className="el-diff">
          {result.ops.map((op, i) => (
            <span key={`${op.type}-${i}`} className={`el-op el-op--${op.type}`}>
              {op.type === 'equal' ? op.text : op.type === 'missing' ? `[${op.text}]` : `~${op.text}~`}
            </span>
          ))}
        </p>
      )}
    </div>
  )
}
