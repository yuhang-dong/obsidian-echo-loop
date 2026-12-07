import test from 'node:test'
import assert from 'node:assert/strict'
import { isModelWeightUrl } from './cache'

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
