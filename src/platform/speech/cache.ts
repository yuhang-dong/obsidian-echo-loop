/** fp16 weights feed WebGPU; the q8 files feed WASM. */
export type ModelVariant = 'fp16' | 'quantized'

/**
 * A model is only usable offline when its ONNX weights are cached. Matching any
 * URL would also accept tokenizer/config JSON and make Settings claim the model
 * is cached while every run still has to fetch the weights. The variant check
 * keeps the WebGPU (fp16) and WASM (q8) caches separate.
 */
export function isModelWeightUrl(url: string, model: string, variant?: ModelVariant): boolean {
  if (!url.includes(model) || !/\.onnx(?:$|[?#])/i.test(url)) return false
  if (variant === 'fp16') return /_fp16\.onnx(?:$|[?#])/i.test(url)
  if (variant === 'quantized') return /_quantized\.onnx(?:$|[?#])/i.test(url)
  return true
}

/** Cache Storage is shared by the page and the workers on the same origin. */
export async function isModelCached(model: string, variant?: ModelVariant): Promise<boolean> {
  if (typeof caches === 'undefined') return false
  for (const name of await caches.keys()) {
    const cache = await caches.open(name)
    for (const request of await cache.keys()) {
      if (isModelWeightUrl(request.url, model, variant)) return true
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
