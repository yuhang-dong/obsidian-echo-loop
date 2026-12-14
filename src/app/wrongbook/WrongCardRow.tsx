import * as React from 'react'
import type { WrongCard } from '../../core/wrongbook/cards'
import { Markdown } from '../Markdown'

interface Props {
  card: WrongCard
  onRemove: (id: string) => void
}

/**
 * One whiteboard row. The body is opaque markdown, so a new kind of mistake
 * (spelling, tense, a whole new practice mode) needs no change here.
 */
export function WrongCardRow({ card, onRemove }: Props) {
  return (
    <li className="el-wrongcard">
      <Markdown text={card.content} className="el-wrongcard__body" />
      <div className="el-wrongcard__side">
        {card.trained > 0 && (
          <span className="el-chip">已训练 {card.trained} 次</span>
        )}
        <button
          type="button"
          className="el-btn el-btn--ghost el-wrongcard__remove"
          title="移出白板，5 秒内可以撤销"
          onClick={() => onRemove(card.id)}
        >
          移出
        </button>
      </div>
    </li>
  )
}
