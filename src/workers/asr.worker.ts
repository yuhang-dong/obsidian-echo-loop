import { preferWebBackend } from './backend'
import { groupWords } from '../core/asr/segments'
import type { TimedChunk } from '../core/asr/segments'
import type { AsrBackend } from '../types'
import { refineSegments } from '../core/asr/refine'
import type { AsrRequest, AsrResponse, SpeechProgress } from './protocol'

// Must run before transformers.js resolves its backend.
preferWebBackend()

type AsrOutput = { text?: unknown; chunks?: unknown }
type AsrPipe = (audio: Float32Array, options: Record<string, unknown>) => Promise<AsrOutput>
type Transformers = typeof import('@huggingface/transformers')

const scope = self as unknown as {
  postMessage: (message: AsrResponse) => void
  addEventListener: (type: 'message', listener: (event: MessageEvent<AsrRequest>) => void) => void
}

let runtime: Transformers | null = null
let pipe: AsrPipe | null = null
let loadedModel = ''
let loadedDevice: AsrBackend = 'wasm'
let englishOnly = true

function post(message: AsrResponse): void {
  scope.postMessage(message)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

interface GpuLike {
  requestAdapter(): Promise<unknown | null>
}

/** Probe before downloading fp16 weights; a worker may not get an adapter. */
async function webGpuAvailable(): Promise<boolean> {
  const gpu = (navigator as unknown as { gpu?: GpuLike }).gpu
  if (gpu === undefined) return false
  try {
    return (await gpu.requestAdapter()) !== null
  } catch {
    return false
  }
}

/** `.en` checkpoints refuse `language` and `task`; multilingual ones require them. */
function isEnglishOnly(model: string): boolean {
  return /\.en(?:[._-]|$)/i.test(model)
}

async function transformers(): Promise<Transformers> {
  if (runtime === null) runtime = await import('@huggingface/transformers')
  const { env } = runtime
  env.allowLocalModels = false
  env.useBrowserCache = true
  const wasm = (env.backends.onnx as { wasm?: { numThreads?: number; proxy?: boolean } }).wasm
  if (wasm !== undefined) {
    // Obsidian's webview is not cross-origin isolated, so SharedArrayBuffer is absent.
    wasm.numThreads = 1
    wasm.proxy = false
  }
  return runtime
}

async function load(request: Extract<AsrRequest, { type: 'load' }>): Promise<void> {
  if (pipe !== null && loadedModel === request.model && loadedDevice === request.device) {
    post({ type: 'ready', id: request.id, model: request.model, backend: loadedDevice })
    return
  }

  const { pipeline } = await transformers()
  pipe = null
  loadedModel = ''
  const progress = (info: unknown): void => {
    post({ type: 'progress', id: request.id, info: info as SpeechProgress })
  }

  const wantsWebGpu = request.device === 'webgpu'
  let backend: AsrBackend = wantsWebGpu && (await webGpuAvailable()) ? 'webgpu' : 'wasm'
  let created
  try {
    created = await pipeline('automatic-speech-recognition', request.model, {
      device: backend,
      dtype: backend === 'webgpu' ? 'fp16' : 'q8',
      progress_callback: progress,
    })
  } catch (failure) {
    if (backend !== 'webgpu') throw failure
    // An unsupported WebGPU kernel must not lose the lesson; retry WASM.
    created = await pipeline('automatic-speech-recognition', request.model, {
      device: 'wasm',
      dtype: 'q8',
      progress_callback: progress,
    })
    backend = 'wasm'
  }

  pipe = created as unknown as AsrPipe
  loadedModel = request.model
  loadedDevice = backend
  englishOnly = isEnglishOnly(request.model)
  post({ type: 'ready', id: request.id, model: request.model, backend })
}

async function transcribe(request: Extract<AsrRequest, { type: 'transcribe' }>): Promise<void> {
  if (pipe === null) throw new Error('语音模型尚未加载')

  const options: Record<string, unknown> = {
    return_timestamps: 'word',
    chunk_length_s: 30,
    stride_length_s: 5,
  }
  if (!englishOnly) {
    options.language = 'en'
    options.task = 'transcribe'
  }

  const output = await pipe(request.audio, options)
  const text = typeof output.text === 'string' ? output.text.trim() : ''
  const chunks = Array.isArray(output.chunks) ? (output.chunks as TimedChunk[]) : []
  const grouped = groupWords(chunks, request.duration)

  if (grouped.length === 0 && text !== '') {
    grouped.push({
      id: 'seg-0',
      index: 0,
      text,
      start: 0,
      end: Math.max(0, request.duration),
    })
  }
  if (grouped.length === 0) throw new Error('这段音频里没有识别到语音')

  // Snap approximate Whisper boundaries to local waveform transitions before
  // the LLM sees them, so every downstream timestamp is already tightened.
  const refined = refineSegments(grouped, request.audio, request.duration)
  const segments = refined.map((segment) => ({
    id: segment.id,
    index: segment.index,
    text: segment.text,
    start: segment.start,
    end: segment.end,
    words: segment.words,
  }))

  post({
    type: 'result',
    id: request.id,
    text,
    segments,
    duration: request.duration,
  })
}

async function handle(request: AsrRequest): Promise<void> {
  switch (request.type) {
    case 'load':
      await load(request)
      return
    case 'transcribe':
      await transcribe(request)
      return
    case 'dispose':
      pipe = null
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
