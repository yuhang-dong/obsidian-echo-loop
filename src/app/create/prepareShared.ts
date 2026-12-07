import { ASR_MODELS } from '../../core/models/catalog'
import type { PrepareOptions } from './types'

export function audioOnly(request: PrepareOptions): boolean {
  return request.input.text.trim() === ''
}

export function abortError(): DOMException {
  return new DOMException('已取消', 'AbortError')
}

/**
 * Long WASM runs cannot be interrupted from inside ONNX; the page aborts the
 * signal and the clients terminate their workers. Every await re-checks so a
 * cancelled draft never turns into a review page.
 */
export function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted === true) throw abortError()
}

export function asrLabel(model: string): string {
  return ASR_MODELS.find((option) => option.id === model)?.label ?? model
}
