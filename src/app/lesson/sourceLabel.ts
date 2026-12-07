import type { Lesson } from '../../types'

const LABELS: Record<Lesson['source'], string> = {
  text: 'Kokoro 合成',
  audio: 'Whisper 转写',
  mixed: '文稿对齐音频',
}

/** Human label for the lesson's audio provenance. */
export function sourceLabel(source: Lesson['source']): string {
  return LABELS[source]
}
