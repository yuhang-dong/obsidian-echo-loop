import { tool } from 'ai'
import { z } from 'zod'

/**
 * A proposal, not a write. The panel renders the input as a card and only the
 * learner's click calls `store.updateWrongCards`; this tool never touches the
 * vault, so a model cannot add a card by itself.
 */
export const suggestKnowledgeCard = tool({
  description: [
    '当回答里出现以后还值得复习的一点——可以迁移到别处用的规则（语法、搭配、用法），或用户正在问的生词、短语、固定表达（词义、词性、用法、易混词）——把它压成一张知识点卡，提议加入错题本。',
    '回答里有多个值得复习的点就多次调用，每条一张卡，不要把两个点塞进一张；生词和短语也可以出卡，不要因为只是问一个词就不调用。只提议，不写入；先回答完，最后再调用。',
    '调用后不要在正文里重复卡片内容，也不要说「已加入错题本」——卡片由界面展示，加不加入由学习者决定。',
  ].join(''),
  inputSchema: z.object({
    title: z.string().min(2).max(40).describe('知识点名称，一个短语，不是句子；生词可写“单词 + 中文意思”'),
    rule: z.string().min(4).max(160).describe('一句话说清什么时候用、为什么；生词写清意思和用法'),
    example: z.string().min(3).max(160).describe('一个短英文例句，可以取自这次检查的句子或用户问的词'),
    contrast: z.string().max(160).optional().describe('可选的易错对比，错误 → 正确；生词可写易混词或常见误用'),
  }),
  execute: async (): Promise<{ shown: boolean }> => ({ shown: true }),
})
