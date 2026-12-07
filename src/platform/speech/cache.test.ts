import test from 'node:test'
import assert from 'node:assert/strict'
import { isModelWeightUrl, ttsVariant } from './cache'

const model = 'onnx-community/whisper-small.en_timestamped'
const base = `https://huggingface.co/${model}/resolve/main`

test('accepts cached ONNX weights', () => {
  assert.equal(isModelWeightUrl(`${base}/onnx/encoder_model_quantized.onnx`, model), true)
  assert.equal(isModelWeightUrl(`${base}/onnx/model.onnx?download=true`, model), true)
})

test('does not treat tokenizer or config JSON as a cached model', () => {
  assert.equal(isModelWeightUrl(`${base}/config.json`, model), false)
  assert.equal(isModelWeightUrl(`${base}/tokenizer.json`, model), false)
  assert.equal(isModelWeightUrl(`${base}/preprocessor_config.json`, model), false)
})

test('ignores ONNX files from another model', () => {
  assert.equal(
    isModelWeightUrl('https://huggingface.co/other/model/resolve/main/onnx/model.onnx', model),
    false,
  )
})

test('separates fp16 (WebGPU) and quantized (WASM) weights', () => {
  const fp16 = `${base}/onnx/encoder_model_fp16.onnx`
  const q8 = `${base}/onnx/encoder_model_quantized.onnx`

  assert.equal(isModelWeightUrl(fp16, model, 'fp16'), true)
  assert.equal(isModelWeightUrl(fp16, model, 'quantized'), false)
  assert.equal(isModelWeightUrl(q8, model, 'quantized'), true)
  assert.equal(isModelWeightUrl(q8, model, 'fp16'), false)
  assert.equal(isModelWeightUrl(q8, model), true)
})

test('fp32 (Kokoro WebGPU) means the plain model weights, not a quantized copy', () => {
  const fp32 = `${base}/onnx/model.onnx`
  const fp16 = `${base}/onnx/model_fp16.onnx`
  const q8 = `${base}/onnx/model_quantized.onnx`

  assert.equal(isModelWeightUrl(fp32, model, 'fp32'), true)
  assert.equal(isModelWeightUrl(fp16, model, 'fp32'), false)
  assert.equal(isModelWeightUrl(q8, model, 'fp32'), false)
  assert.equal(isModelWeightUrl(fp32, model, 'quantized'), false)
})

test('half-precision and integer variants never count as fp32', () => {
  for (const suffix of ['fp16', 'q8f16', 'q4', 'q4f16', 'uint8', 'uint8f16']) {
    const url = `${base}/onnx/model_${suffix}.onnx`
    assert.equal(isModelWeightUrl(url, model, 'fp32'), false, suffix)
  }
})

test('Whisper fp32 encoder weights are not mistaken for fp16 or q8', () => {
  const encoder = `${base}/onnx/encoder_model.onnx`
  assert.equal(isModelWeightUrl(encoder, model, 'fp32'), true)
  assert.equal(isModelWeightUrl(encoder, model, 'fp16'), false)
})

test('maps each TTS backend to the weights it actually loads', () => {
  assert.equal(ttsVariant('webgpu'), 'fp32')
  assert.equal(ttsVariant('wasm'), 'quantized')
})
