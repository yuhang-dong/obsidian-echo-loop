/**
 * Decode a local recording to the one format Whisper wants: 16 kHz mono
 * Float32 PCM. The browser does the decoding; the original file never leaves
 * the device, and no ffmpeg or Node process is involved.
 *
 * The same PCM gives us the exact duration used to clamp ASR timestamps.
 */

const MAX_FILE_BYTES = 120 * 1024 * 1024
const MAX_DURATION_SECONDS = 30 * 60

export interface DecodedAudio {
  pcm: Float32Array
  duration: number
}

function isAudioFile(file: Blob): boolean {
  if (file.type.startsWith('audio/')) return true
  const name = (file as Blob & { name?: string }).name
  return typeof name === 'string' && /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm)$/i.test(name)
}

async function toMono16k(buffer: AudioBuffer): Promise<Float32Array> {
  if (buffer.sampleRate === 16_000 && buffer.numberOfChannels === 1) {
    return buffer.getChannelData(0).slice()
  }
  const frames = Math.max(1, Math.ceil(buffer.duration * 16_000))
  const offline = new OfflineAudioContext(1, frames, 16_000)
  const source = offline.createBufferSource()
  source.buffer = buffer
  source.connect(offline.destination)
  source.start()
  const rendered = await offline.startRendering()
  return rendered.getChannelData(0).slice()
}

export async function decodeAudioFile(file: Blob): Promise<DecodedAudio> {
  if (!isAudioFile(file)) throw new Error('请选择 MP3、M4A、WAV 等音频文件')
  if (file.size > MAX_FILE_BYTES) throw new Error('音频文件超过 120 MB，请先裁剪或压缩')

  const bytes = await file.arrayBuffer()
  let context: AudioContext | null = null
  try {
    try {
      context = new AudioContext({ sampleRate: 16_000 })
    } catch {
      context = new AudioContext()
    }
    let buffer: AudioBuffer
    try {
      buffer = await context.decodeAudioData(bytes)
    } catch {
      throw new Error('浏览器无法解码这个音频，请换一个 MP3 或 WAV 文件')
    }
    if (buffer.duration > MAX_DURATION_SECONDS) {
      throw new Error('首版支持 30 分钟以内的音频')
    }
    const pcm = await toMono16k(buffer)
    return { pcm, duration: pcm.length / 16_000 }
  } finally {
    await context?.close().catch(() => undefined)
  }
}
