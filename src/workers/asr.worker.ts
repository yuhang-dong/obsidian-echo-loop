import { preferWebBackend } from './backend'

preferWebBackend()

interface LoadMessage {
  id: number
  action: 'load'
  model: string
}

const scope = self as unknown as {
  postMessage: (message: unknown) => void
  addEventListener: (type: 'message', listener: (event: MessageEvent<LoadMessage>) => void) => void
}

function post(message: unknown): void {
  scope.postMessage(message)
}

void (async () => {
  // Dynamic import: the backend guard must run before transformers resolves.
  const { env, pipeline } = await import('@huggingface/transformers')

  env.allowLocalModels = false
  env.useBrowserCache = true
  const wasm = (env.backends.onnx as { wasm?: { numThreads?: number } }).wasm
  if (wasm) wasm.numThreads = 1

  scope.addEventListener('message', async (event) => {
    const { id, model } = event.data
    try {
      await pipeline('automatic-speech-recognition', model, {
        device: 'wasm',
        dtype: 'q8',
        progress_callback: (update: unknown) => post({ id, type: 'progress', update }),
      })
      post({ id, type: 'ready' })
    } catch (error) {
      post({ id, type: 'error', message: error instanceof Error ? error.message : String(error) })
    }
  })
})()

export {}
