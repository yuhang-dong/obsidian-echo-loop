import type { Lesson, PracticeKind } from '../../types'

export interface PracticeDefinition {
  kind: PracticeKind
  label: string
  /** One sentence shown in the lesson's practice list. */
  summary: string
  /** Why this lesson cannot run the mode, or null when it can. */
  blockedBy(lesson: Lesson): string | null
}

/**
 * Ordered by preference: the first available mode is the lesson's primary
 * action. Adding a mode means adding one entry here plus a runner.
 */
export const PRACTICES: readonly PracticeDefinition[] = [
  {
    kind: 'dictation',
    label: '听写',
    summary: '用音频或中文提示逐句听写，提交后看正确率和差异。',
    blockedBy: (lesson) => (lesson.sentences.length === 0 ? '课程还没有句子' : null),
  },
]

export interface PracticeOption {
  definition: PracticeDefinition
  blockedReason: string | null
}

export function practiceOptions(lesson: Lesson): PracticeOption[] {
  return PRACTICES.map((definition) => ({
    definition,
    blockedReason: definition.blockedBy(lesson),
  }))
}

export function practiceDefinition(kind: PracticeKind): PracticeDefinition {
  const definition = PRACTICES.find((item) => item.kind === kind)
  if (definition === undefined) throw new Error(`未知练习类型：${kind}`)
  return definition
}
