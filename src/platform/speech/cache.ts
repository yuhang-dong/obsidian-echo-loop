import type { SpeechBackend } from '../../types'

/**
 * fp16 weights feed WebGPU ASR, fp32 feed WebGPU TTS, q8 feeds WASM. The variant
 * check keeps those caches separate.
 */
export type ModelVariant = 'fp16' | 'fp32' | 'quantized'

/** Every non-fp32 ONNX suffix used by the models this plugin loads. */
const NON_FP32 = /_(?:fp16|q8f16|q4f16|q4|int8|uint8f16|uint8|bnb4|quantized)\.onnx(?:$|[?#])/i

/**
 * A model is only usable offline when its ONNX weights are cached. Matching any
 * URL would also accept tokenizer/config JSON and make Settings claim the model
 * is cached while every run still has to fetch the weights.
 */
export function isModelWeightUrl(url: string, model: string, variant?: ModelVariant): boolean {
  if (!url.includes(model) || !/\.onnx(?:$|[?#])/i.test(url)) return false
  if (variant === 'fp16') return /_fp16\.onnx(?:$|[?#])/i.test(url)
  if (variant === 'quantized') return /_quantized\.onnx(?:$|[?#])/i.test(url)
  if (variant === 'fp32') return !NON_FP32.test(url)
  return true
}

/** Kokoro runs fp32 on WebGPU (quantized and fp16 are broken there). */
export function ttsVariant(backend: SpeechBackend): ModelVariant {
  return backend === 'webgpu' ? 'fp32' : 'quantized'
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
