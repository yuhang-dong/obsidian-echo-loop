import * as React from 'react'
import { useEffect, useState } from 'react'
import { activeCards, cardIndex, sortByTrained } from '../../core/wrongbook/cards'
import type { WrongCard } from '../../core/wrongbook/cards'
import { CardComposer } from './CardComposer'
import { WrongCardRow } from './WrongCardRow'
import { WrongMasteredSection } from './WrongMasteredSection'

interface Props {
  cards: WrongCard[]
  loading: boolean
  error: string
  onAdd: (content: string) => Promise<boolean>
  onRemove: (id: string) => Promise<boolean>
  onRestore: (card: WrongCard, index: number) => Promise<boolean>
  onSetMastered: (id: string, mastered: boolean) => Promise<boolean>
  onLearn: () => void
  onTest: () => void
  onBack: () => void
}

interface Undo {
  card: WrongCard
  index: number
}

/** Undo is a 5 second inline bar, not a dialog: removing a card is cheap to
    reverse and the board should never block on a confirmation. */
const UNDO_MS = 5000

export function WrongBoard({
  cards,
  loading,
  error,
  onAdd,
  onRemove,
  onRestore,
  onSetMastered,
  onLearn,
  onTest,
  onBack,
}: Props) {
  const [composing, setComposing] = useState(false)
  const [undo, setUndo] = useState<Undo | null>(null)
  const active = sortByTrained(activeCards(cards), 'asc')
  const mastered = cards.filter((card) => card.mastered)

  useEffect(() => {
    if (undo === null) return
    const timer = window.setTimeout(() => setUndo(null), UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [undo])

  const remove = async (id: string): Promise<void> => {
    const index = cardIndex(cards, id)
    const card = cards[index]
    if (card === undefined) return
    if (await onRemove(id)) setUndo({ card, index })
  }

  const restore = async (): Promise<void> => {
    if (undo === null) return
    const { card, index } = undo
    setUndo(null)
    await onRestore(card, index)
  }

  const restoreMastered = async (id: string): Promise<void> => {
    await onSetMastered(id, false)
  }

  return (
    <div className="el-page">
      <header className="el-topbar">
        <div>
          <h1 className="el-title">错题本</h1>
          <p className="el-subtitle">
            {loading
              ? '加载中…'
              : active.length > 0
                ? `${active.length} 张`
                : mastered.length > 0
                  ? '错题都掌握了'
                  : '空'}
          </p>
        </div>
        <div className="el-actions">
          {active.length > 0 && (
            <button className="el-btn el-btn--primary" onClick={onLearn}>
              逐个学 →
            </button>
          )}
          {active.length > 0 && (
            <button className="el-btn" onClick={onTest}>
              测试
            </button>
          )}
          {cards.length > 0 && (
            <button className="el-btn el-btn--ghost" onClick={() => setComposing(true)}>
              贴一张
            </button>
          )}
          <button className="el-btn el-btn--ghost" onClick={onBack}>
            ← 课程库
          </button>
        </div>
      </header>

      {error !== '' && (
        <p className="el-error" role="alert">
          {error}
        </p>
      )}

      {composing && (
        <CardComposer
          onSubmit={async (content) => {
            const ok = await onAdd(content)
            if (ok) setComposing(false)
            return ok
          }}
          onCancel={() => setComposing(false)}
        />
      )}

      {undo !== null && (
        <div className="el-wrongboard__undo" role="status">
          <span>已移出 1 张</span>
          <button className="el-btn el-btn--ghost" onClick={() => void restore()}>
            撤销
          </button>
        </div>
      )}

      {!loading && active.length === 0 ? (
        <div className="el-empty">
          <p>
            {mastered.length > 0
              ? '错题都掌握了。新的错句还可以贴上来。'
              : '白板是空的。把一句老是错的句子贴上来。'}
          </p>
          <button className="el-btn el-btn--primary" onClick={() => setComposing(true)}>
            贴一张
          </button>
        </div>
      ) : (
        <ul className="el-wrongboard">
          {active.map((card) => (
            <WrongCardRow key={card.id} card={card} onRemove={(id) => void remove(id)} />
          ))}
        </ul>
      )}

      {mastered.length > 0 && (
        <WrongMasteredSection
          cards={mastered}
          onRestore={(id) => void restoreMastered(id)}
          onRemove={(id) => void remove(id)}
        />
      )}
    </div>
  )
}
