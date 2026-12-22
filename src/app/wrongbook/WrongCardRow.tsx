import * as React from 'react'
import type { WrongCard } from '../../core/wrongbook/cards'
import { Markdown } from '../Markdown'

interface Props {
  card: WrongCard
  /** Mastered rows live in the archive and can be put back on the board. */
  mastered?: boolean
  onRemove: (id: string) => void
  onRestore?: (id: string) => void
}

/**
 * One whiteboard row. The body is opaque markdown, so a new kind of mistake
 * (spelling, tense, a whole new practice mode) needs no change here.
 */
export function WrongCardRow({ card, mastered = false, onRemove, onRestore }: Props) {
  return (
    <li className="el-wrongcard">
      <Markdown text={card.content} className="el-wrongcard__body" />
      <div className="el-wrongcard__side">
        {card.trained > 0 && <span className="el-chip">已训练 {card.trained} 次</span>}
        <div className="el-wrongcard__actions">
          {mastered && onRestore !== undefined && (
            <button
              type="button"
              className="el-btn el-btn--ghost"
              title="放回错题本，重新进入学习队列"
              onClick={() => onRestore(card.id)}
            >
              移回
            </button>
          )}
          <button
            type="button"
            className="el-btn el-btn--ghost el-wrongcard__remove"
            title="移出错题本，5 秒内可以撤销"
            onClick={() => onRemove(card.id)}
          >
            移出
          </button>
        </div>
      </div>
    </li>
  )
}
