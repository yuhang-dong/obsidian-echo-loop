import type { AsrRequest, AsrResponse, SpeechProgress } from '../../workers/protocol'
import type { AsrSegment } from '../../core/asr/types'
import type { AsrBackend } from '../../types'

export interface AsrResult {
  text: string
  segments: AsrSegment[]
  duration: number
}

type RequestInput =
  | { type: 'load'; model: string; device: AsrBackend }
  | { type: 'transcribe'; audio: Float32Array; duration: number }

interface Pending {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  onProgress?: (info: SpeechProgress) => void
}

/**
 * Main-thread face of the ASR worker. The worker source is embedded at build
 * time, so the plugin needs no asset route and no Node imports.
 */
export class AsrClient {
  private worker: Worker | null = null
  private blobUrl: string | null = null
  private nextId = 1
  private readonly pending = new Map<number, Pending>()
  private closed = false

  private ensureWorker(): Worker {
    if (this.closed) throw new Error('语音识别已关闭')
    if (this.worker !== null) return this.worker
    const source = typeof __ASR_WORKER__ === 'string' ? __ASR_WORKER__ : ''
    if (source === '') throw new Error('语音识别 worker 未打包')

    this.blobUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
    const worker = new Worker(this.blobUrl, { type: 'module' })
    worker.onmessage = (event: MessageEvent<AsrResponse>) => this.handleMessage(event.data)
    worker.onerror = (event) => {
      const error = new Error(event.message || '语音识别 worker 运行失败')
      this.rejectAll(error)
      this.dispose(error)
    }
    this.worker = worker
    return worker
  }

  private handleMessage(message: AsrResponse): void {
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
    pending.resolve({
      text: message.text,
      segments: message.segments,
      duration: message.duration,
    } satisfies AsrResult)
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
      const request = { ...message, id } as AsrRequest
      if (request.type === 'transcribe') {
        worker.postMessage(request, [request.audio.buffer as ArrayBuffer])
      } else {
        worker.postMessage(request)
      }
    })
  }

  async load(
    model: string,
    onProgress?: (info: SpeechProgress) => void,
    signal?: AbortSignal,
    device: AsrBackend = 'wasm',
  ): Promise<AsrBackend> {
    if (signal?.aborted === true) throw new DOMException('已取消', 'AbortError')
    const onAbort = (): void => {
      this.dispose(new DOMException('已取消', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    try {
      return await this.request<AsrBackend>({ type: 'load', model, device }, onProgress)
    } finally {
      signal?.removeEventListener('abort', onAbort)
    }
  }

  transcribe(audio: Float32Array, duration: number): Promise<AsrResult> {
    return this.request<AsrResult>({ type: 'transcribe', audio, duration })
  }

  dispose(error: Error = new Error('语音识别已关闭')): void {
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
export async function warmupAsr(
  model: string,
  onProgress?: (info: SpeechProgress) => void,
  signal?: AbortSignal,
  device: AsrBackend = 'wasm',
): Promise<AsrBackend> {
  const client = new AsrClient()
  try {
    return await client.load(model, onProgress, signal, device)
  } finally {
    client.dispose()
  }
}
