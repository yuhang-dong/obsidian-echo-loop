/**
 * The wrong-answer whiteboard: a list of `{ id, content, trained, mastered }`.
 *
 * `content` is opaque markdown shown and fed to the model as-is; nothing
 * parses its body. `trained` counts completed study sessions, `mastered` moves
 * a card out of the learning queue into the archived section.
 */
export interface WrongCard {
  /** Stable handle for the list key and for deletion; the body is untouched. */
  id: string
  /** Free-form markdown. Never parsed, never rewritten. */
  content: string
  /** How many times the learner finished a study session; old files read 0. */
  trained: number
  /** Passed a test and confirmed by the learner; old files read false. */
  mastered: boolean
}

/** No `l`/`o`/`0`/`1`: these ids get read out loud when debugging a file. */
const ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789'
const ID_LENGTH = 6

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** A missing or broken count must never cost the card itself. */
function readTrained(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  return Math.floor(value)
}

/** Only an explicit true archives a card; broken values keep it active. */
function readMastered(value: unknown): boolean {
  return value === true
}

export function newCardId(
  taken: ReadonlySet<string>,
  random: () => number = Math.random,
): string {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let id = ''
    for (let i = 0; i < ID_LENGTH; i += 1) {
      id += ID_ALPHABET[Math.floor(random() * ID_ALPHABET.length)]
    }
    if (!taken.has(id)) return id
  }
  // Only reachable with a broken random source; better than an infinite loop.
  throw new Error('错题本生成 id 失败，再试一次。')
}

/** Line endings and surrounding blank space are not part of the card. */
export function normalizeContent(content: string): string {
  return content.replace(/\r\n?/g, '\n').trim()
}

/**
 * A bare array and `{ cards: [...] }` are both accepted. Anything else throws:
 * a file we cannot recognise must not be read as an empty board, because the
 * next write would replace it.
 */
function readList(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw
  if (isRecord(raw) && Array.isArray(raw.cards)) return raw.cards
  throw new Error('白板文件不是卡片数组。')
}

/**
 * Reads the stored file. A bare array and `{ cards: [...] }` are both accepted;
 * items without usable content are dropped, and a missing or repeated id is
 * replaced instead of failing the whole board.
 */
export function parseCards(raw: unknown, random: () => number = Math.random): WrongCard[] {
  const list = readList(raw)

  const cards: WrongCard[] = []
  const taken = new Set<string>()
  for (const item of list) {
    if (!isRecord(item)) continue
    const content = typeof item.content === 'string' ? normalizeContent(item.content) : ''
    if (content === '') continue
    const given = typeof item.id === 'string' ? item.id.trim() : ''
    const id = given === '' || taken.has(given) ? newCardId(taken, random) : given
    taken.add(id)
    cards.push({
      id,
      content,
      trained: readTrained(item.trained),
      mastered: readMastered(item.mastered),
    })
  }
  return cards
}

/**
 * Adds a card at the top. The same body is never stored twice: a repeated
 * sentence (or a re-recorded one) moves the existing card back to the front
 * instead of piling up copies.
 */
export function addCard(cards: readonly WrongCard[], id: string, content: string): WrongCard[] {
  const text = normalizeContent(content)
  if (text === '') return [...cards]
  // Re-pasting the same body keeps its training history but reopens a mastered
  // card: the mistake came back, so it belongs in the learning queue again.
  const previous = cards.find((card) => card.content === text)
  const rest = cards.filter((card) => card.content !== text)
  return [
    { id, content: text, trained: previous?.trained ?? 0, mastered: false },
    ...rest,
  ]
}

/** Adds several cards in one write; repeat bodies still keep their training. */
export function addCards(
  cards: readonly WrongCard[],
  entries: readonly { id: string; content: string }[],
): WrongCard[] {
  let next = [...cards]
  for (const entry of [...entries].reverse()) next = addCard(next, entry.id, entry.content)
  return next
}

export function removeCard(cards: readonly WrongCard[], id: string): WrongCard[] {
  return cards.filter((card) => card.id !== id)
}

/** One finished study batch records one training session on this card. */
export function incrementTrained(cards: readonly WrongCard[], id: string): WrongCard[] {
  return cards.map((card) =>
    card.id === id ? { ...card, trained: card.trained + 1 } : card,
  )
}

/** Puts a removed card back where it was; the undo path. */
export function insertCard(
  cards: readonly WrongCard[],
  card: WrongCard,
  index: number,
): WrongCard[] {
  const rest = cards.filter((entry) => entry.id !== card.id && entry.content !== card.content)
  const at = Math.min(Math.max(index, 0), rest.length)
  return [...rest.slice(0, at), card, ...rest.slice(at)]
}

/** Marks or unmarks a card; the training count is kept as it was. */
export function setMastered(
  cards: readonly WrongCard[],
  id: string,
  mastered: boolean,
): WrongCard[] {
  return cards.map((card) => (card.id === id ? { ...card, mastered } : card))
}

/**
 * Learning order: least-trained first so a new session never starts again at
 * the card just practiced. Same counts keep their stored order.
 */
export function sortByTrained(
  cards: readonly WrongCard[],
  direction: 'asc' | 'desc' = 'asc',
): WrongCard[] {
  return cards
    .map((card, index) => ({ card, index }))
    .sort((a, b) => {
      const delta =
        direction === 'asc'
          ? a.card.trained - b.card.trained
          : b.card.trained - a.card.trained
      return delta !== 0 ? delta : a.index - b.index
    })
    .map((entry) => entry.card)
}

/** Active cards are the learning queue; mastered cards live in the archive. */
export function activeCards(cards: readonly WrongCard[]): WrongCard[] {
  return cards.filter((card) => !card.mastered)
}

/**
 * Learning starts from the least-trained card, testing from the most-trained
 * one. Both skip mastered cards entirely.
 */
export function sessionQueue(
  cards: readonly WrongCard[],
  mode: 'learn' | 'test',
): WrongCard[] {
  return sortByTrained(activeCards(cards), mode === 'test' ? 'desc' : 'asc')
}

export function masteredCards(cards: readonly WrongCard[]): WrongCard[] {
  return cards.filter((card) => card.mastered)
}

export function cardIndex(cards: readonly WrongCard[], id: string): number {
  return cards.findIndex((card) => card.id === id)
}
