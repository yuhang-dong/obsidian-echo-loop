import type { Sentence } from '../../types'
import { planTextLesson } from '../../core/create/text'
import { preferredVoice } from '../../core/create/voices'
import { mixSpeech } from '../../core/audio/mix'
import { encodeWav } from '../../core/audio/wav'
import { computeWaveform } from '../../core/audio/waveform'
import { TTS_MODEL } from '../../core/models/catalog'
import { TtsClient } from '../../platform/speech/tts'
import { isModelCached, ttsVariant } from '../../platform/speech/cache'
import type { CreateProgress, DraftLesson, PrepareOptions } from './types'
import { abortError, throwIfAborted } from './prepareShared'

export async function prepareFromText(request: PrepareOptions): Promise<DraftLesson> {
  const report = request.onProgress
  const signal = request.signal
  const text = request.input.text.trim()
  report({ stage: 'plan', message: '模型正在切句、翻译并判断说话人…' })

  const plan = await planTextLesson(request.chat, {
    text,
    title: request.input.title,
    preferred: preferredVoice(request.config.ttsVoice),
  })
  throwIfAborted(signal)

  const backend = request.config.ttsBackend
  const cached = await isModelCached(TTS_MODEL, ttsVariant(backend))
  throwIfAborted(signal)
  report({
    stage: 'tts',
    message: cached ? '正在载入本机 Kokoro 模型…' : '正在加载 Kokoro 语音模型…',
  })

  const tts = new TtsClient()
  const onAbort = (): void => tts.dispose(abortError())
  signal?.addEventListener('abort', onAbort, { once: true })
  try {
    const actual = await tts.load(
      TTS_MODEL,
      (info) => {
        // transformers reports progress while reading cached files too; only
        // call it a download when the weights are actually missing.
        if (!cached && typeof info.progress === 'number') {
          report({
            stage: 'tts',
            message: `正在下载 Kokoro 语音模型 ${Math.round(info.progress)}%`,
            percent: info.progress,
          })
        }
      },
      signal,
      backend,
    )
    throwIfAborted(signal)
    const fallback = actual !== backend
    const reportTts = (progress: CreateProgress): void => {
      report(fallback ? { ...progress, notice: 'WebGPU 不可用，已回退 WASM 合成' } : progress)
    }

    const clips: Array<{ audio: Float32Array; sampleRate: number }> = []
    for (const [index, sentence] of plan.sentences.entries()) {
      throwIfAborted(signal)
      reportTts({
        stage: 'tts',
        message: `正在合成第 ${index + 1} / ${plan.sentences.length} 句…`,
        current: index + 1,
        total: plan.sentences.length,
        percent: Math.round((index / plan.sentences.length) * 100),
      })
      clips.push(await tts.synthesize(sentence.ttsText, sentence.voice))
    }
    throwIfAborted(signal)

    const sampleRate = clips[0].sampleRate
    if (clips.some((clip) => clip.sampleRate !== sampleRate)) {
      throw new Error('语音片段采样率不一致，无法拼接')
    }
    reportTts({ stage: 'mix', message: '正在拼接音频并计算时间戳…' })
    const mixed = mixSpeech(clips.map((clip) => clip.audio), sampleRate)
    const waveform = computeWaveform(mixed.samples, mixed.duration)
    const sentences: Sentence[] = plan.sentences.map((sentence, index) => ({
      en: sentence.en,
      zh: sentence.zh,
      start: mixed.timings[index].start,
      end: mixed.timings[index].end,
      speaker: sentence.speaker,
      voice: sentence.voice,
      ttsText: sentence.ttsText,
    }))

    return {
      title: plan.title,
      source: 'text',
      duration: mixed.duration,
      sentences,
      speakers: plan.speakers,
      audio: new Blob([encodeWav(mixed.samples, sampleRate)], { type: 'audio/wav' }),
      audioExt: 'wav',
      generated: true,
      waveform,
    }
  } finally {
    signal?.removeEventListener('abort', onAbort)
    tts.dispose()
  }
}
