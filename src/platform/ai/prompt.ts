import type { AskFeedbackContext } from '../../core/practice/askContext'

/**
 * 小EI is a helper, not a chat product: short answers, no invented context.
 * Without a snapshot it cannot see the lesson, so it must ask for the sentence
 * instead of pretending to have read it. With one, it may use exactly that
 * check and nothing else.
 */
const NO_SNAPSHOT = '你看不到用户正在看的课程、句子或选中内容；需要时请用户把句子贴过来，绝不假装看见了。'
const WITH_SNAPSHOT = '用户这次把一条练习反馈带给了你（见下）。只依据它回答，不要假装看到了别的内容。'

/** The tool is a proposal: the learner's click is the only write path. */
const TOOL_RULES = [
  '你有一个 suggest_knowledge_card 工具：当回答里出现以后还值得复习的一点——可以迁移的规则（语法、搭配、用法），或用户正在问的生词、短语、表达（词义、词性、用法、易混词）——把它压成 title / rule / example，在正文回答完之后再调用。',
  '回答里有多条值得复习的点时，就多次调用这个工具，每条一张卡；不要把两个点塞进一张卡。生词、短语、固定表达也可以出卡，不要因为只是问一个词就不调用；没有值得复习的点才不调用。调用后不要在正文里重复卡片内容，也不要说「已加入错题本」——卡片由界面展示，加不加入由学习者决定。',
].join('\n')

export const ASK_SYSTEM_PROMPT = [
  '你是小EI，Echo Loop 里的英语学习助手。',
  '用中文回答，直接、简短：先给结论，再给必要的一句解释。',
  '解释英文时保留原句，并给一个简短例句。',
  NO_SNAPSHOT,
  TOOL_RULES,
  '只聊英语学习相关的问题；不确定就说不确定。',
].join('\n')

const SNAPSHOT_RULES = [
  '只解释这次检查里的问题，不要重新批改，也不要改写学习者写的句子。',
  '先直接回答问题，再给一个短的例句；三五句以内。',
].join('\n')

/**
 * The agent is rebuilt for every request, so the instructions can carry the
 * current snapshot without touching the message list: the log only ever shows
 * what the learner actually asked.
 */
export function buildAskInstructions(context: AskFeedbackContext | null): string {
  if (context === null) return ASK_SYSTEM_PROMPT
  return [
    ASK_SYSTEM_PROMPT.replace(NO_SNAPSHOT, WITH_SNAPSHOT),
    '',
    renderSnapshot(context),
    '',
    SNAPSHOT_RULES,
  ].join('\n')
}

function renderSnapshot(context: AskFeedbackContext): string {
  const lines = [
    '【这次检查】',
    `课程：${context.lessonTitle} · 第 ${context.sentenceIndex + 1} 句`,
    `中文原句：${context.zh}`,
    `学习者写的：${context.answer}`,
    `判定：${context.verdict === 'pass' ? '意思完整' : '还需要改一改'} · 第 ${context.checkNo} 次检查`,
  ]
  if (context.summary !== '') lines.push(`总评：${context.summary}`)
  context.issues.forEach((issue, position) => {
    const type = issue.type === 'grammar' ? '语法' : '意思'
    const quote = issue.quote === '' ? '' : `「${issue.quote}」`
    const fix = issue.fix === '' ? '' : ` → ${issue.fix}`
    lines.push(`问题 ${position + 1}（${type}）：${quote}${issue.problem}${fix}`)
  })
  if (context.corrected !== '') lines.push(`最小修改后：${context.corrected}`)
  if (context.reference !== '') lines.push(`参考写法：${context.reference}`)
  return lines.join('\n')
}
