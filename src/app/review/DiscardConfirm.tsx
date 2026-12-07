import * as React from 'react'

interface Props {
  message: string
  onContinue: () => void
  onDiscard: () => void
}

/** Inline confirmation for leaving the review page without saving. */
export function DiscardConfirm({ message, onContinue, onDiscard }: Props) {
  return (
    <div className="el-card el-confirm el-confirm--block" role="group" aria-label="确认放弃">
      <span className="el-confirm__text">{message}</span>
      <button className="el-btn el-btn--ghost" onClick={onContinue}>
        继续编辑
      </button>
      <button className="el-btn el-btn--danger" onClick={onDiscard}>
        放弃并返回
      </button>
    </div>
  )
}
