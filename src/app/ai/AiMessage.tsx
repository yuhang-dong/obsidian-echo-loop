import * as React from 'react'
import type { AskMessage } from '../../platform/ai/ask'
import type { AskFeedbackContext } from '../../core/practice/askContext'
import type { KnowledgePoint } from '../../core/wrongbook/knowledgeCard'
import { AiKnowledgeCard } from './AiKnowledgeCard'
import { AiMarkdown } from './AiMarkdown'
import { messageText } from './messageText'

interface Props {
  message: AskMessage
  /** The last assistant message owns the caret while the stream is open. */
  streaming: boolean
  /** The check this thread is about; the card's source comes from it. */
  context: AskFeedbackContext | null
  onAddKnowledgeCard: (content: string) => Promise<void>
}

interface CardPart {
  toolCallId: string
  point: KnowledgePoint
}

/** A card appears once its input is complete; partial JSON is not previewed. */
function knowledgeCards(message: AskMessage): CardPart[] {
  if (message.role !== 'assistant') return []
  const cards: CardPart[] = []
  for (const part of message.parts) {
    if (part.type !== 'tool-suggest_knowledge_card') continue
    if (part.state !== 'input-available' && part.state !== 'output-available') continue
    cards.push({ toolCallId: part.toolCallId, point: part.input })
  }
  return cards
}

export function AiMessage({ message, streaming, context, onAddKnowledgeCard }: Props) {
  const text = messageText(message)
  const cards = knowledgeCards(message)
  if (text === '' && cards.length === 0) return null

  const source =
    context === null
      ? null
      : { lessonTitle: context.lessonTitle, sentenceIndex: context.sentenceIndex }

  return (
    <li className={`el-ai__msg el-ai__msg--${message.role}`}>
      {text !== '' &&
        (message.role === 'assistant' ? (
          <AiMarkdown text={text} streaming={streaming} />
        ) : (
          <p className="el-ai__text">{text}</p>
        ))}
      {cards.map((card) => (
        <AiKnowledgeCard
          key={card.toolCallId}
          point={card.point}
          source={source}
          onAdd={onAddKnowledgeCard}
        />
      ))}
    </li>
  )
}
