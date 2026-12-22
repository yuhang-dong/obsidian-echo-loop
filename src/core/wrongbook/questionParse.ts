import type {
  ChoiceQuestion,
  WrongQuestion,
  WrongQuestionKind,
} from './questionTypes'

const DEFAULT_PROMPT: Record<WrongQuestionKind, string> = {
  choice: '选出正确答案',
  listening: '听录音，选出你听到的英文',
  fill: '把空格里缺少的词或短语填上',
  translate: '把下面的中文翻译成英文',
  correct: '下面这句有错，写出改正后的句子',
  dictation: '听录音，写出你听到的句子',
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** A string or a string array, trimmed and without empty entries. */
export function asTextList(value: unknown): string[] {
  if (typeof value === 'string') {
    const text = asText(value)
    return text === '' ? [] : [text]
  }
  if (!Array.isArray(value)) return []
  return value.map(asText).filter((text) => text !== '')
}

export function readKind(value: unknown): WrongQuestionKind | null {
  switch (value) {
    case 'choice':
      return 'choice'
    case 'listening':
      return 'listening'
    case 'fill':
      return 'fill'
    case 'translate':
      return 'translate'
    case 'correct':
      return 'correct'
    case 'dictation':
      return 'dictation'
    default:
      return null
  }
}

function readOptions(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const options = value.map(asText).filter((option) => option !== '')
  return options.length >= 2 && options.length <= 4 ? options : []
}

/** Accepts a zero-based index or a letter ("A", "B."); anything else is junk. */
function readAnswer(value: unknown, optionCount: number): number | null {
  let index: number | null = null
  if (typeof value === 'number' && Number.isInteger(value)) {
    index = value
  } else if (typeof value === 'string') {
    const text = value.trim()
    if (/^\d+$/.test(text)) {
      index = Number.parseInt(text, 10)
    } else {
      const letter = text.match(/^([A-Za-z])[.)]?$/)
      if (letter !== null) index = letter[1].toUpperCase().charCodeAt(0) - 65
    }
  }
  return index !== null && index >= 0 && index < optionCount ? index : null
}

function readAnswers(item: Record<string, unknown>): string[] {
  const list = [...asTextList(item.answers), ...asTextList(item.answer)]
  return [...new Set(list)].slice(0, 4)
}

interface Common {
  prompt: string
  stem: string
  explanation: string
  focus: string
}

function common(item: Record<string, unknown>, kind: WrongQuestionKind): Common {
  return {
    prompt: asText(item.prompt) || DEFAULT_PROMPT[kind],
    stem: asText(item.stem),
    explanation: asText(item.explanation),
    focus: asText(item.focus),
  }
}

function parseChoice(item: Record<string, unknown>, kind: 'choice' | 'listening'): ChoiceQuestion | null {
  const options = readOptions(item.options)
  if (options.length === 0) return null
  const answer = readAnswer(item.answer, options.length)
  if (answer === null) return null
  let audioText = ''
  if (kind === 'listening') {
    audioText = asText(item.audioText) || options[answer] || ''
    if (audioText === '') return null
  }
  return { kind, ...common(item, kind), options, answer, audioText }
}

function parseFill(item: Record<string, unknown>): WrongQuestion | null {
  const answers = readAnswers(item)
  if (answers.length === 0) return null
  return { kind: 'fill', ...common(item, 'fill'), answers }
}

function parseTranslate(item: Record<string, unknown>): WrongQuestion | null {
  let answers = readAnswers(item)
  const reference = asText(item.reference) || answers[0] || ''
  const mustUse = [...new Set(asTextList(item.mustUse ?? item.must_use))].slice(0, 3)
  if (reference === '' && answers.length === 0) return null
  if (answers.length === 0 && reference !== '') answers = [reference]
  return { kind: 'translate', ...common(item, 'translate'), reference, mustUse, answers }
}

function parseCorrect(item: Record<string, unknown>): WrongQuestion | null {
  const stem = asText(item.stem)
  const answers = readAnswers(item)
  if (stem === '' || answers.length === 0) return null
  return { kind: 'correct', ...common(item, 'correct'), answers }
}

function parseDictation(item: Record<string, unknown>): WrongQuestion | null {
  const answers = readAnswers(item)
  const audioText = asText(item.audioText) || answers[0] || ''
  if (audioText === '') return null
  return {
    kind: 'dictation',
    ...common(item, 'dictation'),
    audioText,
    answers: answers.length > 0 ? answers : [audioText],
  }
}

export function parseQuestion(item: Record<string, unknown>, kind: WrongQuestionKind): WrongQuestion | null {
  switch (kind) {
    case 'choice':
    case 'listening':
      return parseChoice(item, kind)
    case 'fill':
      return parseFill(item)
    case 'translate':
      return parseTranslate(item)
    case 'correct':
      return parseCorrect(item)
    case 'dictation':
      return parseDictation(item)
  }
}

