import type { Config } from '../../types'
import type { SpeechProgress } from '../../workers/protocol'
import { decodeAudioFile } from '../audio/decode'
import { AsrClient } from './asr'

export interface TranscribeOptions {
  signal?: AbortSignal
  onProgress?: (info: SpeechProgress) => void
  /** Called once the model is loaded and inference is about to start. */
  onReady?: () => void
}

/**
 * One worker-backed Whisper pipeline per practice page. Keeping the client
 * alive means later sentences only run inference instead of reloading weights.
 */
export class DictationTranscriber {
  private client = new AsrClient()
  private disposed = false

  async transcribe(blob: Blob, config: Config, options: TranscribeOptions = {}): Promise<string> {
    if (this.disposed) throw new Error('语音转写已关闭')

    // decodeAudioFile accepts audio blobs, but MediaRecorder may not label one.
    const file = new File([blob], 'dictation.webm', {
      type: blob.type === '' ? 'audio/webm' : blob.type,
    })
    const decoded = await decodeAudioFile(file).catch(() => {
      throw new Error('无法解码这段录音，请重试或直接输入。')
    })
    const isAborted = (): boolean => options.signal?.aborted === true
    if (isAborted()) throw new DOMException('已取消', 'AbortError')

    const onAbort = (): void => this.abort()
    options.signal?.addEventListener('abort', onAbort, { once: true })
    try {
      await this.client.load(config.asrModel, options.onProgress, options.signal, config.asrBackend)
      if (isAborted()) throw new DOMException('已取消', 'AbortError')
      options.onReady?.()
      const result = await this.client.transcribe(decoded.pcm, decoded.duration)
      return result.text.trim()
    } finally {
      options.signal?.removeEventListener('abort', onAbort)
    }
  }

  /** Page close: release the worker; do not reuse this instance afterwards. */
  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.client.dispose()
  }

  /** Cancelling inference kills the worker, so the next recording starts fresh. */
  private abort(): void {
    if (this.disposed) return
    this.client.dispose(new DOMException('已取消', 'AbortError'))
    this.client = new AsrClient()
  }
}
