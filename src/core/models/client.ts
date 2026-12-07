import { TTS_MODEL } from './catalog'

export interface ProgressUpdate {
  status?: string
  file?: string
  progress?: number
}

interface WorkerReply {
  id: number
  type: 'progress' | 'ready' | 'error'
  update?: ProgressUpdate
  message?: string
}

/**
 * Model downloads run inside a dedicated worker built from source embedded by
 * esbuild (Blob URL), so the settings UI never blocks on ONNX/WASM work.
 */
function warmup(
  source: string,
  model: string,
  onProgress?: (update: ProgressUpdate) => void,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new DOMException('已取消', 'AbortError'))
      return
    }

    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
    const worker = new Worker(url, { type: 'module' })
    const id = 1
    let settled = false

    const cleanup = (): void => {
      worker.terminate()
      URL.revokeObjectURL(url)
      signal?.removeEventListener('abort', onAbort)
    }

    const finish = (action: () => void): void => {
      if (settled) return
      settled = true
      cleanup()
      action()
    }

    function onAbort(): void {
      finish(() => reject(new DOMException('已取消', 'AbortError')))
    }

    signal?.addEventListener('abort', onAbort)

    worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      const reply = event.data
      if (reply.id !== id) return
      if (reply.type === 'progress') {
        if (reply.update !== undefined) onProgress?.(reply.update)
        return
      }
      if (reply.type === 'ready') finish(resolve)
      else finish(() => reject(new Error(reply.message ?? '模型加载失败')))
    }

    worker.onerror = (event) => {
      finish(() => reject(new Error(event.message)))
    }

    worker.postMessage({ id, action: 'load', model })
  })
}

export function warmupAsr(
  model: string,
  onProgress?: (update: ProgressUpdate) => void,
  signal?: AbortSignal,
): Promise<void> {
  return warmup(__ASR_WORKER__, model, onProgress, signal)
}

export function warmupTts(
  onProgress?: (update: ProgressUpdate) => void,
  signal?: AbortSignal,
): Promise<void> {
  return warmup(__TTS_WORKER__, TTS_MODEL, onProgress, signal)
}

/** Cache Storage is shared by the page and the workers on the same origin. */
export async function isModelCached(model: string): Promise<boolean> {
  if (typeof caches === 'undefined') return false
  for (const name of await caches.keys()) {
    const cache = await caches.open(name)
    for (const request of await cache.keys()) {
      if (request.url.includes(model)) return true
    }
  }
  return false
}

export async function removeModelCache(model: string): Promise<number> {
  if (typeof caches === 'undefined') return 0
  let removed = 0
  for (const name of await caches.keys()) {
    const cache = await caches.open(name)
    for (const request of await cache.keys()) {
      if (request.url.includes(model)) {
        await cache.delete(request)
        removed += 1
      }
    }
  }
  return removed
}
