import { TTS_MODEL } from '../../core/models/catalog'
import type { SpeechBackend } from '../../types'
import type { SpeechProgress, TtsRequest, TtsResponse } from '../../workers/protocol'

export interface TtsAudio {
  audio: Float32Array
  sampleRate: number
}

type RequestInput =
  | { type: 'load'; model: string; device: SpeechBackend }
  | { type: 'synthesize'; text: string; voice: string; speed: number }

interface Pending {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  onProgress?: (info: SpeechProgress) => void
}

/** Main-thread face of the Kokoro worker. */
export class TtsClient {
  private worker: Worker | null = null
  private blobUrl: string | null = null
  private nextId = 1
  private readonly pending = new Map<number, Pending>()
  private closed = false

  private ensureWorker(): Worker {
    if (this.closed) throw new Error('语音合成已关闭')
    if (this.worker !== null) return this.worker
    const source = typeof __TTS_WORKER__ === 'string' ? __TTS_WORKER__ : ''
    if (source === '') throw new Error('语音合成 worker 未打包')

    this.blobUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
    const worker = new Worker(this.blobUrl, { type: 'module' })
    worker.onmessage = (event: MessageEvent<TtsResponse>) => this.handleMessage(event.data)
    worker.onerror = (event) => {
      const error = new Error(event.message || '语音合成 worker 运行失败')
      this.rejectAll(error)
      this.dispose(error)
    }
    this.worker = worker
    return worker
  }

  private handleMessage(message: TtsResponse): void {
    const pending = this.pending.get(message.id)
    if (pending === undefined) return
    if (message.type === 'progress') {
      pending.onProgress?.(message.info)
      return
    }
    this.pending.delete(message.id)
    if (message.type === 'error') {
      pending.reject(new Error(message.message))
      return
    }
    if (message.type === 'ready') {
      pending.resolve(message.backend)
      return
    }
    pending.resolve({ audio: message.audio, sampleRate: message.sampleRate } satisfies TtsAudio)
  }

  private request<T>(
    message: RequestInput,
    onProgress?: (info: SpeechProgress) => void,
  ): Promise<T> {
    const worker = this.ensureWorker()
    const id = this.nextId++
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        resolve: resolve as (value: unknown) => void,
        reject,
        ...(onProgress === undefined ? {} : { onProgress }),
      })
      worker.postMessage({ ...message, id } as TtsRequest)
    })
  }

  async load(
    model: string,
    onProgress?: (info: SpeechProgress) => void,
    signal?: AbortSignal,
    device: SpeechBackend = 'wasm',
  ): Promise<SpeechBackend> {
    if (signal?.aborted === true) throw new DOMException('已取消', 'AbortError')
    const onAbort = (): void => {
      this.dispose(new DOMException('已取消', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    try {
      return await this.request<SpeechBackend>({ type: 'load', model, device }, onProgress)
    } finally {
      signal?.removeEventListener('abort', onAbort)
    }
  }

  synthesize(text: string, voice: string, speed = 1): Promise<TtsAudio> {
    return this.request<TtsAudio>({ type: 'synthesize', text, voice, speed })
  }

  dispose(error: Error = new Error('语音合成已关闭')): void {
    if (this.closed) return
    this.closed = true
    this.rejectAll(error)
    if (this.worker !== null) {
      this.worker.terminate()
      this.worker = null
    }
    if (this.blobUrl !== null) {
      URL.revokeObjectURL(this.blobUrl)
      this.blobUrl = null
    }
  }

  private rejectAll(error: Error): void {
    for (const pending of this.pending.values()) pending.reject(error)
    this.pending.clear()
  }
}

/** Settings download/verify path: load once, then release the worker. */
export async function warmupTts(
  onProgress?: (info: SpeechProgress) => void,
  signal?: AbortSignal,
  device: SpeechBackend = 'wasm',
): Promise<SpeechBackend> {
  const client = new TtsClient()
  try {
    return await client.load(TTS_MODEL, onProgress, signal, device)
  } finally {
    client.dispose()
  }
}
