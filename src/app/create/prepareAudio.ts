import { cleanTranscript } from '../../core/create/clean'
import { alignTranscript } from '../../core/create/align'
import { MAX_TEXT_CHARS } from '../../core/create/limits'
import { splitSentences } from '../../core/split'
import { computeWaveform } from '../../core/audio/waveform'
import { audioExtension } from '../../core/audio/extension'
import { decodeAudioFile } from '../../platform/audio/decode'
import { AsrClient } from '../../platform/speech/asr'
import type { AsrResult } from '../../platform/speech/asr'
import { isModelCached } from '../../platform/speech/cache'
import type { DraftLesson, PrepareOptions } from './types'
import { abortError, asrLabel, audioOnly, throwIfAborted } from './prepareShared'

export async function prepareFromAudio(request: PrepareOptions): Promise<DraftLesson> {
  const report = request.onProgress
  const signal = request.signal
  const file = request.input.file
  if (file === null) throw new Error('没有音频')
  const text = request.input.text.trim()
  if (text.length > MAX_TEXT_CHARS) {
    throw new Error(`文稿超过 ${MAX_TEXT_CHARS} 字符，请先把文稿分成两课`)
  }

  report({ stage: 'decode', message: '正在读取音频…' })
  const decoded = await decodeAudioFile(file)
  throwIfAborted(signal)
  const waveform = computeWaveform(decoded.pcm, decoded.duration)

  const model = request.config.asrModel
  const backend = request.config.asrBackend
  const variant = backend === 'webgpu' ? 'fp16' : 'quantized'
  const backendLabel = backend === 'webgpu' ? 'WebGPU' : 'CPU'
  const label = asrLabel(model)
  const slow = /whisper-(medium|large)/i.test(model)
  const cached = await isModelCached(model, variant)
  throwIfAborted(signal)
  report({
    stage: 'transcribe',
    message: cached
      ? `正在载入本机 ${label} 模型（${backendLabel}）…`
      : `正在加载 ${label} 模型（${backendLabel}）…`,
  })

  const asr = new AsrClient()
  const onAbort = (): void => asr.dispose(abortError())
  signal?.addEventListener('abort', onAbort, { once: true })
  let result: AsrResult | null = null
  try {
    const actual = await asr.load(
      model,
      (info) => {
        // Cache hits also emit progress; do not call them downloads.
        if (!cached && typeof info.progress === 'number') {
          report({
            stage: 'transcribe',
            message: `正在下载 ${label} 模型 ${Math.round(info.progress)}%`,
            percent: info.progress,
          })
        }
      },
      signal,
      backend,
    )
    throwIfAborted(signal)
    const used = actual === 'webgpu' ? 'WebGPU' : 'CPU'
    const fallback = actual === backend ? '' : '（WebGPU 初始化失败，已回退 CPU）'
    const pace = slow
      ? actual === 'webgpu'
        ? '；大模型仍可能需要几分钟以上'
        : '；CPU 单线程下可能需要数十分钟'
      : ''
    report({
      stage: 'transcribe',
      message: `正在用 ${label}（${used}）识别语音${pace}${fallback}…`,
    })
    result = await asr.transcribe(decoded.pcm, decoded.duration)
    throwIfAborted(signal)
  } finally {
    signal?.removeEventListener('abort', onAbort)
    asr.dispose()
  }
  if (result === null) throw new Error('语音识别没有返回结果')

  throwIfAborted(signal)
  const source = audioOnly(request) ? 'audio' : 'mixed'
  if (audioOnly(request)) {
    report({ stage: 'clean', message: '模型正在整理识别结果并翻译…' })
    const plan = await cleanTranscript(request.chat, {
      segments: result.segments,
      title: request.input.title,
    })
    throwIfAborted(signal)
    return {
      title: plan.title,
      source,
      duration: decoded.duration,
      sentences: plan.sentences,
      speakers: [],
      audio: file,
      audioExt: audioExtension(file),
      generated: false,
      waveform,
    }
  }

  const docSentences = splitSentences(text)
  report({ stage: 'align', message: '模型正在把文稿对齐到音频时间戳…' })
  const plan = await alignTranscript(request.chat, {
    docSentences,
    segments: result.segments,
    duration: decoded.duration,
    title: request.input.title,
  })
  throwIfAborted(signal)
  return {
    title: plan.title,
    source,
    duration: decoded.duration,
    sentences: plan.sentences,
    speakers: [],
    audio: file,
    audioExt: audioExtension(file),
    generated: false,
    waveform,
  }
}
