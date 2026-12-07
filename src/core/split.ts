/**
 * Split a pasted script into practice sentences without an LLM.
 *
 * The document is the authority in the audio+script flow, so the splitter must
 * be deterministic and lossless: every non-whitespace character ends up in
 * exactly one sentence. Lines inside a paragraph are joined first, because
 * transcripts are often hard-wrapped; blank lines still start a new paragraph.
 */

const ABBREVIATIONS = new Set([
  'mr',
  'mrs',
  'ms',
  'dr',
  'prof',
  'sr',
  'jr',
  'st',
  'vs',
  'etc',
  'eg',
  'ie',
  'fig',
  'approx',
  'us',
  'uk',
  'am',
  'pm',
])

/**
 * Company suffixes often end a sentence ("Acme Inc.") but also appear mid
 * sentence ("Acme Inc. is hiring"). Only keep them attached when the next word
 * is lowercase.
 */
const AMBIGUOUS = new Set(['inc', 'ltd', 'dept', 'co'])

/** True when the text before a candidate boundary ends in a known abbreviation. */
function endsWithAbbreviation(prefix: string, next: string): boolean {
  const match = prefix.match(/([A-Za-z][A-Za-z.]*)\.$/)
  if (match === null) return false
  const token = match[1].toLowerCase().replace(/\./g, '')
  if (ABBREVIATIONS.has(token)) return true
  if (AMBIGUOUS.has(token)) return /^[a-z]/.test(next)
  // A single capital is an initial ("J. Smith"), not a sentence end.
  return /^[a-z]$/.test(token)
}

function splitLine(line: string): string[] {
  const sentences: string[] = []
  let start = 0
  const boundary = /[.!?]+["')\]]?(?=\s+|$)/g

  for (const match of line.matchAll(boundary)) {
    const index = match.index ?? 0
    const end = index + match[0].length
    const candidate = line.slice(start, end).trim()
    if (candidate === '') {
      start = end
      continue
    }
    const next = line.slice(end).trimStart().slice(0, 1)
    if (endsWithAbbreviation(candidate, next)) continue
    sentences.push(candidate)
    start = end
  }

  const tail = line.slice(start).trim()
  if (tail !== '') sentences.push(tail)
  return sentences
}

export function splitSentences(text: string): string[] {
  const normalized = text.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').trim()
  if (normalized === '') return []

  const sentences: string[] = []
  for (const block of normalized.split(/\n\s*\n/)) {
    // Join hard-wrapped lines; sentence punctuation is still the boundary.
    const joined = block.split('\n').map((line) => line.trim()).filter(Boolean).join(' ')
    if (joined === '') continue
    sentences.push(...splitLine(joined))
  }
  return sentences
}
