import * as React from 'react'
import type { WrongCard } from '../../core/wrongbook/cards'
import { WrongCardRow } from './WrongCardRow'

interface Props {
  cards: WrongCard[]
  onRestore: (id: string) => void
  onRemove: (id: string) => void
}

/** Archived cards stay out of the queue but remain one click from returning. */
export function WrongMasteredSection({ cards, onRestore, onRemove }: Props) {
  return (
    <details className="el-wrongboard__mastered">
      <summary className="el-wrongboard__mastered-summary">
        <span className="el-wrongboard__mastered-title">已掌握</span>
        <span className="el-chip">{cards.length}</span>
      </summary>
      <ul className="el-wrongboard">
        {cards.map((card) => (
          <WrongCardRow
            key={card.id}
            card={card}
            mastered
            onRestore={onRestore}
            onRemove={onRemove}
          />
        ))}
      </ul>
    </details>
  )
}
