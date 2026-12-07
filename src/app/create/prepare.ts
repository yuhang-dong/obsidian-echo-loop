import type { Sentence } from '../../types'
import { planTextLesson } from '../../core/create/text'
import { cleanTranscript } from '../../core/create/clean'
import { alignTranscript } from '../../core/create/align'
import { MAX_TEXT_CHARS } from '../../core/create/limits'
import { preferredVoice } from '../../core/create/voices'
import { splitSentences } from '../../core/split'
import { mixSpeech } from '../../core/audio/mix'
import { encodeWav } from '../../core/audio/wav'
import { computeWaveform } from '../../core/audio/waveform'
import { audioExtension } from '../../core/audio/extension'
import { TTS_MODEL } from '../../core/models/catalog'
import { decodeAudioFile } from '../../platform/audio/decode'
import { AsrClient } from '../../platform/speech/asr'
import type { AsrResult } from '../../platform/speech/asr'
import { TtsClient } from '../../platform/speech/tts'
import type { DraftLesson, PrepareOptions } from './types'

function audioOnly(request: PrepareOptions): boolean {
  return request.input.text.trim() === ''
}

/**
 * Turn a script, a recording, or both into a reviewable lesson. Nothing is
 * written to the vault here; the confirmation page owns the save.
 */
export async function prepareDraft(request: PrepareOptions): Promise<DraftLesson> {
  const file = request.input.file
  if (file === null) return prepareFromText(request)
  return prepareFromAudio(request)
}

async function prepareFromText(request: PrepareOptions): Promise<DraftLesson> {
  const report = request.onProgress
  const text = request.input.text.trim()
  report({ stage: 'plan', message: '模型正在切句、翻译并判断说话人…' })

  const plan = await planTextLesson(request.chat, {
    text,
    title: request.input.title,
    preferred: preferredVoice(request.config.ttsVoice),
  })

  report({ stage: 'tts', message: '正在加载 Kokoro 语音模型…' })
  const tts = new TtsClient()
  try {
    await tts.load(TTS_MODEL, (info) => {
      if (typeof info.progress === 'number') {
        report({
          stage: 'tts',
          message: `正在下载 Kokoro 语音模型 ${Math.round(info.progress)}%`,
          percent: info.progress,
        })
      }
    })

    const clips: Array<{ audio: Float32Array; sampleRate: number }> = []
    for (const [index, sentence] of plan.sentences.entries()) {
      report({
        stage: 'tts',
        message: `正在合成第 ${index + 1} / ${plan.sentences.length} 句…`,
        current: index + 1,
        total: plan.sentences.length,
        percent: Math.round((index / plan.sentences.length) * 100),
      })
      clips.push(await tts.synthesize(sentence.ttsText, sentence.voice))
    }

    const sampleRate = clips[0].sampleRate
    if (clips.some((clip) => clip.sampleRate !== sampleRate)) {
      throw new Error('语音片段采样率不一致，无法拼接')
    }
    report({ stage: 'mix', message: '正在拼接音频并计算时间戳…' })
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
    tts.dispose()
  }
}

async function prepareFromAudio(request: PrepareOptions): Promise<DraftLesson> {
  const report = request.onProgress
  const file = request.input.file
  if (file === null) throw new Error('没有音频')
  const text = request.input.text.trim()
  if (text.length > MAX_TEXT_CHARS) {
    throw new Error(`文稿超过 ${MAX_TEXT_CHARS} 字符，请先把文稿分成两课`)
  }

  report({ stage: 'decode', message: '正在读取音频…' })
  const decoded = await decodeAudioFile(file)
  const waveform = computeWaveform(decoded.pcm, decoded.duration)

  report({ stage: 'transcribe', message: '正在加载 Whisper 模型…' })
  const asr = new AsrClient()
  let result: AsrResult | null = null
  try {
    await asr.load(request.config.asrModel, (info) => {
      if (typeof info.progress === 'number') {
        report({
          stage: 'transcribe',
          message: `正在下载 Whisper 模型 ${Math.round(info.progress)}%`,
          percent: info.progress,
        })
      }
    })
    report({ stage: 'transcribe', message: '正在识别语音，可能需要几分钟…' })
    result = await asr.transcribe(decoded.pcm, decoded.duration)
  } finally {
    asr.dispose()
  }
  if (result === null) throw new Error('语音识别没有返回结果')

  const source = audioOnly(request) ? 'audio' : 'mixed'
  if (audioOnly(request)) {
    report({ stage: 'clean', message: '模型正在整理识别结果并翻译…' })
    const plan = await cleanTranscript(request.chat, {
      segments: result.segments,
      title: request.input.title,
    })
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
