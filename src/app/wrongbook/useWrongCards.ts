import { useCallback, useEffect, useState } from 'react'
import type { Store } from '../../platform/store'
import { addCard, insertCard, newCardId, removeCard } from '../../core/wrongbook/cards'
import type { WrongCard } from '../../core/wrongbook/cards'

const UNREADABLE = '白板文件读不出来，改动没有写入。修好 EnglishLearning/wrongbook.json 再试。'

export interface WrongCards {
  cards: WrongCard[]
  loading: boolean
  unreadable: boolean
  error: string
  refresh: () => void
  add: (content: string) => Promise<boolean>
  master: (id: string) => Promise<boolean>
  restore: (card: WrongCard, index: number) => Promise<boolean>
}

/**
 * The whiteboard is one file; every change re-reads it before writing, so a
 * card added elsewhere is never lost to an in-memory copy.
 */
export function useWrongCards(store: Store): WrongCards {
  const [cards, setCards] = useState<WrongCard[]>([])
  const [loading, setLoading] = useState(true)
  const [unreadable, setUnreadable] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(() => {
    setLoading(true)
    void store
      .loadWrongCards()
      .then((snapshot) => {
        setCards(snapshot.cards)
        setUnreadable(snapshot.unreadable)
        setError(snapshot.unreadable ? UNREADABLE : '')
      })
      .catch((failure: unknown) => {
        setError(failure instanceof Error ? failure.message : String(failure))
      })
      .finally(() => setLoading(false))
  }, [store])

  useEffect(() => {
    refresh()
  }, [refresh])

  const commit = useCallback(
    async (change: (current: WrongCard[]) => WrongCard[]): Promise<boolean> => {
      try {
        const snapshot = await store.updateWrongCards(change)
        setCards(snapshot.cards)
        setUnreadable(snapshot.unreadable)
        setError(snapshot.unreadable ? UNREADABLE : '')
        return !snapshot.unreadable
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : String(failure))
        return false
      }
    },
    [store],
  )

  const add = useCallback(
    (content: string) =>
      commit((current) =>
        addCard(current, newCardId(new Set(current.map((card) => card.id))), content),
      ),
    [commit],
  )

  const master = useCallback((id: string) => commit((current) => removeCard(current, id)), [commit])

  const restore = useCallback(
    (card: WrongCard, index: number) => commit((current) => insertCard(current, card, index)),
    [commit],
  )

  return { cards, loading, unreadable, error, refresh, add, master, restore }
}
