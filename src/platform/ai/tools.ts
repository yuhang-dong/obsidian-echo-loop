import { tool } from 'ai'
import { z } from 'zod'

/**
 * A proposal, not a write. The panel renders the input as a card and only the
 * learner's click calls `store.updateWrongCards`; this tool never touches the
 * vault, so a model cannot add a card by itself.
 */
export const suggestKnowledgeCard = tool({
  description: [
    '当回答里出现一条可以迁移到别处用的规则（语法、搭配、用法）时，把它压成一张知识点卡，提议加入错题本。',
    '只提议，不写入；一次回答最多一张；先回答完，最后再调用。',
    '调用后不要在正文里重复卡片内容，也不要说「已加入错题本」——卡片由界面展示，加不加入由学习者决定。',
  ].join(''),
  inputSchema: z.object({
    title: z.string().min(2).max(40).describe('知识点名称，一个短语，不是句子'),
    rule: z.string().min(4).max(160).describe('一句话说清什么时候用、为什么'),
    example: z.string().min(3).max(160).describe('一个短英文例句，可以取自这次检查的句子'),
    contrast: z.string().max(160).optional().describe('可选的易错对比，错误 → 正确'),
  }),
  execute: async (): Promise<{ shown: boolean }> => ({ shown: true }),
})
