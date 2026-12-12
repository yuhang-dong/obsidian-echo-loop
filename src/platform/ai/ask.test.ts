import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import type { Config } from '../../types'
import { createAskTransport } from './ask'
import type { AskMessage } from './ask'

let baseUrl = ''
let lastBody = ''

const server = createServer((request, response) => {
  let body = ''
  request.on('data', (chunk) => {
    body += chunk
  })
  request.on('end', () => {
    lastBody = body
    response.writeHead(200, { 'Content-Type': 'text/event-stream' })
    const delta = (content: string) =>
      `data: ${JSON.stringify({
        id: 'chunk-1',
        object: 'chat.completion.chunk',
        created: 1,
        model: 'deepseek-chat',
        choices: [{ index: 0, delta: { content }, finish_reason: null }],
      })}\n\n`
    response.write(delta('你'))
    response.write(delta('好'))
    response.end('data: [DONE]\n\n')
  })
})

before(async () => {
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address() as AddressInfo
  baseUrl = `http://127.0.0.1:${address.port}/v1`
})

after(() => {
  server.close()
})

/** Read lazily: the server port is only known after `before` runs. */
function config(): Config {
  return {
    baseUrl,
    model: 'deepseek-chat',
    asrModel: 'tiny',
    asrBackend: 'wasm',
    ttsBackend: 'wasm',
    ttsVoice: 'af_heart',
  }
}

const messages: AskMessage[] = [
  { id: 'user-1', role: 'user', parts: [{ type: 'text', text: '打个招呼' }] },
]

test('streams an answer from an OpenAI-compatible endpoint', async () => {
  const transport = createAskTransport(config, () => 'test-key')
  const stream = await transport.sendMessages({
    trigger: 'submit-message',
    chatId: 'test',
    messageId: undefined,
    messages,
    abortSignal: undefined,
  })

  const reader = stream.getReader()
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (value.type === 'text-delta') text += value.delta
  }

  assert.equal(text, '你好')
})

test('asks for a stream and sends the configured model', () => {
  const body = JSON.parse(lastBody) as { stream?: boolean; model?: string }
  assert.equal(body.stream, true)
  assert.equal(body.model, 'deepseek-chat')
})

test('offers the knowledge card tool to the model', () => {
  const body = JSON.parse(lastBody) as {
    tools?: Array<{ function?: { name?: string } }>
  }
  assert.ok(body.tools?.some((tool) => tool.function?.name === 'suggest_knowledge_card'))
})
