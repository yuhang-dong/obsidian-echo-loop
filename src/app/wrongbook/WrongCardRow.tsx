import * as React from 'react'
import type { WrongCard } from '../../core/wrongbook/cards'
import { Markdown } from '../Markdown'

interface Props {
  card: WrongCard
  onMaster: (id: string) => void
}

/**
 * One whiteboard row. The body is opaque markdown, so a new kind of mistake
 * (spelling, tense, a whole new practice mode) needs no change here.
 */
export function WrongCardRow({ card, onMaster }: Props) {
  return (
    <li className="el-wrongcard">
      <Markdown text={card.content} className="el-wrongcard__body" />
      <button
        type="button"
        className="el-btn el-btn--ghost el-wrongcard__master"
        title="从白板擦掉，5 秒内可以撤销"
        onClick={() => onMaster(card.id)}
      >
        已掌握
      </button>
    </li>
  )
}
