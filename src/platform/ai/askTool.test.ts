import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { Config } from '../../types'
import { createAskTransport } from './ask'
import type { AskMessage } from './ask'

const point = {
  title: '一般现在时：第三人称单数加 -s',
  rule: '主语是 he / she / it 或单数名词时，一般现在时的动词加 -s。',
  example: 'The city wakes slowly.',
}

/**
 * One step only: the tool input is the card, so the agent must not spend a
 * second model request asking what to do with the result.
 */
test('streams the card input and output in one model request', async () => {
  let requests = 0
  const server = createServer((request, response) => {
    request.on('data', () => undefined)
    request.on('end', () => {
      requests += 1
      response.writeHead(200, { 'Content-Type': 'text/event-stream' })
      const chunk = (delta: unknown, finish: string | null = null) =>
        JSON.stringify({
          id: 'chunk-1',
          object: 'chat.completion.chunk',
          created: 1,
          model: 'deepseek-chat',
          choices: [{ index: 0, delta, finish_reason: finish }],
        })
      response.write(
        `data: ${chunk({
          tool_calls: [
            {
              index: 0,
              id: 'call_1',
              type: 'function',
              function: {
                name: 'suggest_knowledge_card',
                arguments: JSON.stringify(point),
              },
            },
          ],
        })}\n\n`,
      )
      response.write(`data: ${chunk({}, 'tool_calls')}\n\n`)
      response.end('data: [DONE]\n\n')
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))

  try {
    const address = server.address() as AddressInfo
    const config: Config = {
      baseUrl: `http://127.0.0.1:${address.port}/v1`,
      model: 'deepseek-chat',
      asrModel: 'tiny',
      asrBackend: 'wasm',
      ttsBackend: 'wasm',
      ttsVoice: 'af_heart',
    }
    const transport = createAskTransport(() => config, () => 'test-key')
    const messages: AskMessage[] = [
      { id: 'user-1', role: 'user', parts: [{ type: 'text', text: '为什么加 -s？' }] },
    ]
    const stream = await transport.sendMessages({
      trigger: 'submit-message',
      chatId: 'test',
      messageId: undefined,
      messages,
      abortSignal: undefined,
    })

    let input: unknown
    let output: unknown
    const reader = stream.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (value.type === 'tool-input-available') input = value.input
      if (value.type === 'tool-output-available') output = value.output
    }

    assert.equal(requests, 1)
    assert.deepEqual(input, point)
    assert.deepEqual(output, { shown: true })
  } finally {
    server.close()
  }
})
