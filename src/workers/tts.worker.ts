import { preferWebBackend } from './backend'
import { webGpuAvailable } from './webgpu'
import { isUsableSpeech } from '../core/audio/verify'
import type { SpeechBackend } from '../types'
import type { SpeechProgress, TtsRequest, TtsResponse } from './protocol'

// Must run before transformers.js or kokoro-js resolves their backend.
preferWebBackend()

type RawSpeech = { audio: Float32Array; sampling_rate: number }
type Kokoro = {
  generate(text: string, options: { voice: string; speed: number }): Promise<RawSpeech>
}
type Dtype = 'fp32' | 'q8'

/** Long enough to prove the decoder works, short enough to stay cheap. */
const PROBE_TEXT = 'Hello, this is a test.'
const PROBE_VOICE = 'af_heart'

const scope = self as unknown as {
  postMessage: (message: TtsResponse, transfer?: Transferable[]) => void
  addEventListener: (type: 'message', listener: (event: MessageEvent<TtsRequest>) => void) => void
}

let tts: Kokoro | null = null
let loadedModel = ''
let loadedDevice: SpeechBackend = 'wasm'

function post(message: TtsResponse, transfer?: Transferable[]): void {
  if (transfer === undefined) scope.postMessage(message)
  else scope.postMessage(message, transfer)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

async function createKokoro(
  model: string,
  backend: SpeechBackend,
  onProgress: (info: unknown) => void,
): Promise<Kokoro> {
  const dtype: Dtype = backend === 'webgpu' ? 'fp32' : 'q8'
  const { KokoroTTS } = await import('kokoro-js')
  const created = await KokoroTTS.from_pretrained(model, {
    dtype,
    device: backend,
    progress_callback: onProgress,
  })
  return created as unknown as Kokoro
}

/**
 * kokoro-js recommends fp32 for WebGPU: quantized weights are unsupported there
 * and fp16 overflows to NaN. Even fp32 can load and still emit garbage, so a
 * probe sentence has to come back finite and audible before it is trusted.
 */
async function openSession(
  model: string,
  device: SpeechBackend,
  onProgress: (info: unknown) => void,
): Promise<{ tts: Kokoro; backend: SpeechBackend }> {
  const wanted: SpeechBackend = device === 'webgpu' && (await webGpuAvailable()) ? 'webgpu' : 'wasm'
  if (wanted === 'wasm') {
    return { tts: await createKokoro(model, 'wasm', onProgress), backend: 'wasm' }
  }
  try {
    const created = await createKokoro(model, 'webgpu', onProgress)
    const probe = await created.generate(PROBE_TEXT, { voice: PROBE_VOICE, speed: 1 })
    if (!isUsableSpeech(probe.audio, probe.sampling_rate)) {
      throw new Error('WebGPU 语音输出无效')
    }
    return { tts: created, backend: 'webgpu' }
  } catch {
    // A broken kernel must not lose the lesson; WASM q8 always works.
    return { tts: await createKokoro(model, 'wasm', onProgress), backend: 'wasm' }
  }
}

async function load(request: Extract<TtsRequest, { type: 'load' }>): Promise<void> {
  if (tts !== null && loadedModel === request.model && loadedDevice === request.device) {
    post({ type: 'ready', id: request.id, model: request.model, backend: loadedDevice })
    return
  }

  tts = null
  loadedModel = ''
  const progress = (info: unknown): void => {
    post({ type: 'progress', id: request.id, info: info as SpeechProgress })
  }
  const session = await openSession(request.model, request.device, progress)
  tts = session.tts
  loadedModel = request.model
  loadedDevice = session.backend
  post({ type: 'ready', id: request.id, model: request.model, backend: session.backend })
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
