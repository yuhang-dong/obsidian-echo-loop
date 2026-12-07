import { preferWebBackend } from './backend'
import type { SpeechProgress, TtsRequest, TtsResponse } from './protocol'

// Must run before transformers.js or kokoro-js resolves their backend.
preferWebBackend()

type RawSpeech = { audio: Float32Array; sampling_rate: number }
type Kokoro = {
  generate(text: string, options: { voice: string; speed: number }): Promise<RawSpeech>
}
type Transformers = typeof import('@huggingface/transformers')

const scope = self as unknown as {
  postMessage: (message: TtsResponse, transfer?: Transferable[]) => void
  addEventListener: (type: 'message', listener: (event: MessageEvent<TtsRequest>) => void) => void
}

let runtime: Transformers | null = null
let tts: Kokoro | null = null
let loadedModel = ''

function post(message: TtsResponse, transfer?: Transferable[]): void {
  if (transfer === undefined) scope.postMessage(message)
  else scope.postMessage(message, transfer)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

async function prepareRuntime(): Promise<Transformers> {
  if (runtime === null) runtime = await import('@huggingface/transformers')
  const { env } = runtime
  env.allowLocalModels = false
  env.useBrowserCache = true
  const wasm = (env.backends.onnx as { wasm?: { numThreads?: number; proxy?: boolean } }).wasm
  if (wasm !== undefined) {
    wasm.numThreads = 1
    wasm.proxy = false
  }
  return runtime
}

async function load(request: Extract<TtsRequest, { type: 'load' }>): Promise<void> {
  if (tts !== null && loadedModel === request.model) {
    post({ type: 'ready', id: request.id, model: request.model })
    return
  }

  await prepareRuntime()
  const { KokoroTTS } = await import('kokoro-js')
  const progress = (info: unknown): void => {
    post({ type: 'progress', id: request.id, info: info as SpeechProgress })
  }
  const created = await KokoroTTS.from_pretrained(request.model, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: progress,
  })
  tts = created as unknown as Kokoro
  loadedModel = request.model
  post({ type: 'ready', id: request.id, model: request.model })
}

async function synthesize(request: Extract<TtsRequest, { type: 'synthesize' }>): Promise<void> {
  if (tts === null) throw new Error('语音模型尚未加载')
  if (request.text.trim() === '') throw new Error('没有可合成的文本')

  const result = await tts.generate(request.text, {
    voice: request.voice,
    speed: request.speed,
  })
  const buffer = result.audio.buffer as ArrayBuffer
  post({ type: 'result', id: request.id, audio: result.audio, sampleRate: result.sampling_rate }, [
    buffer,
  ])
}

async function handle(request: TtsRequest): Promise<void> {
  switch (request.type) {
    case 'load':
      await load(request)
      return
    case 'synthesize':
      await synthesize(request)
      return
    case 'dispose':
      tts = null
      loadedModel = ''
      return
  }
}

let queue: Promise<void> = Promise.resolve()
scope.addEventListener('message', (event) => {
  const request = event.data
  queue = queue
    .then(() => handle(request))
    .catch((error: unknown) => {
      post({ type: 'error', id: request.id, message: errorMessage(error) })
    })
})

export {}
