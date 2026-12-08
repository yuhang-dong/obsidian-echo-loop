import type { AskMessage } from '../../platform/ai/ask'

/** Only text parts exist in this version; tool and data parts are ignored. */
export function messageText(message: AskMessage): string {
  return message.parts.reduce(
    (text, part) => (part.type === 'text' ? text + part.text : text),
    '',
  )
}
