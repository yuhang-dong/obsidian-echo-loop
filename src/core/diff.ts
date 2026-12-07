import type { DiffOp } from '../types'

/** Lowercase, strip punctuation, collapse whitespace. Apostrophes stay. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function tokenize(text: string): string[] {
  const normalized = normalize(text)
  return normalized === '' ? [] : normalized.split(' ')
}

function lcs(a: string[], b: string[]): number[][] {
  const table: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  )
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i][j] =
        a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1])
    }
  }
  return table
}

/**
 * Word-level diff of what the learner typed against the answer key.
 * `missing` are words the learner left out, `extra` are words they added.
 */
export function diff(correct: string, input: string): { ops: DiffOp[]; accuracy: number } {
  const a = tokenize(correct)
  const b = tokenize(input)
  const table = lcs(a, b)

  const ops: DiffOp[] = []
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      ops.push({ type: 'equal', text: a[i] })
      i += 1
      j += 1
    } else if (j < b.length && (i === a.length || table[i][j + 1] >= table[i + 1][j])) {
      ops.push({ type: 'extra', text: b[j] })
      j += 1
    } else {
      ops.push({ type: 'missing', text: a[i] })
      i += 1
    }
  }

  const hits = ops.filter((op) => op.type === 'equal').length
  const denominator = Math.max(a.length, b.length, 1)
  return { ops, accuracy: hits / denominator }
}
