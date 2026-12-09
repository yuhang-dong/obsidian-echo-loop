import type { App } from 'obsidian'
import { normalizePath } from 'obsidian'
import { parseCards } from '../core/wrongbook/cards'
import type { WrongCard } from '../core/wrongbook/cards'

/** One synced file, next to the lessons it outlives. */
const PATH = 'EnglishLearning/wrongbook.json'
const DIR = 'EnglishLearning'

export interface WrongCardsSnapshot {
  cards: WrongCard[]
  /**
   * The file exists but cannot be read. Callers must not write defaults over
   * it: a half-synced or hand-broken file is recoverable, an overwritten one
   * is not.
   */
  unreadable: boolean
}

export async function loadWrongCards(app: App): Promise<WrongCardsSnapshot> {
  const adapter = app.vault.adapter
  const path = normalizePath(PATH)
  try {
    if (!(await adapter.exists(path))) return { cards: [], unreadable: false }
    const raw = await adapter.read(path)
    // iCloud can expose the file before its content arrives; that is not an
    // empty board.
    if (raw.trim() === '') throw new Error('wrongbook is empty')
    return { cards: parseCards(JSON.parse(raw) as unknown), unreadable: false }
  } catch {
    return { cards: [], unreadable: true }
  }
}

/**
 * Read-modify-write of the whole board: one more card cannot clobber a change
 * made elsewhere, because the change is applied to what is on disk now.
 */
export async function updateWrongCards(
  app: App,
  change: (cards: WrongCard[]) => WrongCard[],
): Promise<WrongCardsSnapshot> {
  const current = await loadWrongCards(app)
  if (current.unreadable) return current
  const next = change(current.cards)
  if (!(await app.vault.adapter.exists(DIR))) await app.vault.adapter.mkdir(DIR)
  await app.vault.adapter.write(normalizePath(PATH), JSON.stringify(next, null, 2))
  return { cards: next, unreadable: false }
}
