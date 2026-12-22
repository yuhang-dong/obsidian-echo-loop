import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { Config } from '../../types'
import { createAskTransport } from './ask'
import type { AskMessage } from './ask'

const rule = {
  title: '一般现在时：第三人称单数加 -s',
  rule: '主语是 he / she / it 或单数名词时，一般现在时的动词加 -s。',
  example: 'The city wakes slowly.',
}
const word = {
  title: 'abandon：放弃',
  rule: '动词，表示“放弃、抛弃”，常用 abandon doing sth。',
  example: 'They abandoned the plan.',
}

interface Sent {
  requests: number
  inputs: unknown[]
  outputs: unknown[]
}

/**
 * Serves one assistant response carrying `points` as tool calls, then lets the
 * real transport run. One step only: the tool input is the card, so the agent
 * must not spend a second model request asking what to do with the result.
 */
async function sendCards(points: readonly (typeof rule)[]): Promise<Sent> {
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
      const toolCalls = points.map((point, index) => ({
        index,
        id: `call_${index + 1}`,
        type: 'function',
        function: {
          name: 'suggest_knowledge_card',
          arguments: JSON.stringify(point),
        },
      }))
      response.write(`data: ${chunk({ tool_calls: toolCalls })}\n\n`)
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

    const inputs: unknown[] = []
    const outputs: unknown[] = []
    const reader = stream.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (value.type === 'tool-input-available') inputs.push(value.input)
      if (value.type === 'tool-output-available') outputs.push(value.output)
    }
    return { requests, inputs, outputs }
  } finally {
    server.close()
  }
}

test('streams the card input and output in one model request', async () => {
  const sent = await sendCards([rule])
  assert.equal(sent.requests, 1)
  assert.deepEqual(sent.inputs, [rule])
  assert.deepEqual(sent.outputs, [{ shown: true }])
})

test('one answer can carry several card proposals in the same step', async () => {
  const sent = await sendCards([rule, word])
  assert.equal(sent.requests, 1)
  assert.deepEqual(sent.inputs, [rule, word])
  assert.deepEqual(sent.outputs, [{ shown: true }, { shown: true }])
})
