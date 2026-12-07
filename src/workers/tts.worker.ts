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
  // Imports stay dynamic: the guard above has to run before transformers or
  // kokoro-js resolve their backend, otherwise Node's worker_threads leaks in.
  const [{ env }, { KokoroTTS }] = await Promise.all([
    import('@huggingface/transformers'),
    import('kokoro-js'),
  ])

  env.allowLocalModels = false
  env.useBrowserCache = true
  const wasm = (env.backends.onnx as { wasm?: { numThreads?: number } }).wasm
  if (wasm) wasm.numThreads = 1

  scope.addEventListener('message', async (event) => {
    const { id, model } = event.data
    try {
      await KokoroTTS.from_pretrained(model, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (update: unknown) => post({ id, type: 'progress', update }),
      })
      post({ id, type: 'ready' })
    } catch (error) {
      post({ id, type: 'error', message: error instanceof Error ? error.message : String(error) })
    }
  })
})()

export {}
