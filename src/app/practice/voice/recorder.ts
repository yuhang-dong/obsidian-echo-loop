/** MIME types in preference order; the first supported one wins. */
const RECORDING_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/aac',
] as const

export const MAX_RECORDING_SECONDS = 30

/** Empty string means "let MediaRecorder choose its default". */
export function pickRecordingMime(isSupported: (mime: string) => boolean): string {
  return RECORDING_MIME_TYPES.find((mime) => isSupported(mime)) ?? ''
}

/** Both the recorder and a secure context are required; older webviews may lack them. */
export function canRecord(): boolean {
  if (typeof navigator === 'undefined' || typeof MediaRecorder === 'undefined') return false
  return typeof navigator.mediaDevices?.getUserMedia === 'function'
}

export function formatSeconds(total: number): string {
  const safe = Math.max(0, Math.floor(total))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/** Actionable microphone failures; the text box is always the fallback. */
export function microphoneError(error: unknown): string {
  if (error instanceof DOMException) {
    switch (error.name) {
      case 'NotAllowedError':
      case 'SecurityError':
        return '麦克风权限被拒绝。请在系统设置里允许 Obsidian 使用麦克风，或继续用键盘输入。'
      case 'NotFoundError':
      case 'DevicesNotFoundError':
        return '没有找到麦克风。接一个麦克风，或继续用键盘输入。'
      case 'NotReadableError':
      case 'TrackStartError':
        return '麦克风被其他应用占用。稍后再试，或继续用键盘输入。'
      case 'OverconstrainedError':
      case 'ConstraintNotSatisfiedError':
        return '当前麦克风不支持所需的录音设置。换一个设备，或继续用键盘输入。'
      case 'AbortError':
        return '录音已取消。'
      default:
        break
    }
  }
  return error instanceof Error ? error.message : '无法使用麦克风，请继续用键盘输入。'
}

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  channelCount: 1,
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
}

/**
 * A single microphone recording. The recorder chooses the first MIME the
 * webview supports and resolves with one Blob after stop; the stream is always
 * released, including on error and abort.
 */
export class RecordingSession {
  private readonly stream: MediaStream
  private readonly recorder: MediaRecorder
  private readonly stopped: Promise<Blob>
  private context: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private samples: Uint8Array<ArrayBuffer> | null = null

  static async start(): Promise<RecordingSession> {
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: AUDIO_CONSTRAINTS })
    } catch (failure) {
      const overconstrained =
        failure instanceof DOMException &&
        (failure.name === 'OverconstrainedError' || failure.name === 'ConstraintNotSatisfiedError')
      if (!overconstrained) throw failure
      // Some mobile microphones reject channelCount/processing constraints.
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    }
    try {
      const mime = pickRecordingMime((type) => {
        try {
          return MediaRecorder.isTypeSupported(type)
        } catch {
          return false
        }
      })
      const recorder = new MediaRecorder(stream, mime === '' ? undefined : { mimeType: mime })
      return new RecordingSession(stream, recorder, mime)
    } catch (failure) {
      stream.getTracks().forEach((track) => track.stop())
      throw failure
    }
  }

  private constructor(stream: MediaStream, recorder: MediaRecorder, mime: string) {
    this.stream = stream
    this.recorder = recorder
    const chunks: BlobPart[] = []
    this.stopped = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      recorder.onstop = () =>
        resolve(new Blob(chunks, { type: recorder.mimeType || mime || 'audio/webm' }))
      recorder.onerror = () => reject(new Error('录音失败，请重试或直接输入。'))
    })
    recorder.start(250)
    try {
      const context = new AudioContext()
      const analyser = context.createAnalyser()
      analyser.fftSize = 256
      context.createMediaStreamSource(stream).connect(analyser)
      void context.resume().catch(() => undefined)
      this.context = context
      this.analyser = analyser
      this.samples = new Uint8Array(new ArrayBuffer(analyser.fftSize))
    } catch {
      // A missing AudioContext only costs the level meter, not the recording.
    }
  }

  /** 0–1 RMS level for the live meter; 0 when the analyser is unavailable. */
  readLevel(): number {
    if (this.analyser === null || this.samples === null) return 0
    this.analyser.getByteTimeDomainData(this.samples)
    let sum = 0
    for (const sample of this.samples) {
      const value = (sample - 128) / 128
      sum += value * value
    }
    return Math.min(1, Math.sqrt(sum / this.samples.length) * 5)
  }

  async stop(): Promise<Blob> {
    if (this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop()
      } catch {
        // The stop event still fires, or the promise rejects below.
      }
    }
    this.stream.getTracks().forEach((track) => track.stop())
    this.closeLevel()
    return this.stopped
  }

  abort(): void {
    this.stream.getTracks().forEach((track) => track.stop())
    this.closeLevel()
    if (this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop()
      } catch {
        // Already stopped.
      }
    }
    void this.stopped.catch(() => undefined)
  }

  private closeLevel(): void {
    const context = this.context
    this.context = null
    this.analyser = null
    this.samples = null
    if (context !== null) void context.close().catch(() => undefined)
  }
}
