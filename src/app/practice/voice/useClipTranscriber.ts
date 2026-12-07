import { useEffect, useRef, useState } from 'react'
import type { Config } from '../../../types'
import { DictationTranscriber } from '../../../platform/speech/dictation'

export type VoiceStage = 'loading' | 'transcribing' | null

export interface ClipTranscriber {
  stage: VoiceStage
  progress: number | null
  transcribe: (blob: Blob, config: Config, signal: AbortSignal, active: () => boolean) => Promise<string>
  reset: () => void
}

/**
 * Owns one Whisper worker for the practice page. The parent decides when a
 * clip is active; this hook only reports loading/transcribing progress.
 */
export function useClipTranscriber(): ClipTranscriber {
  const [stage, setStage] = useState<VoiceStage>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const transcriberRef = useRef<DictationTranscriber | null>(null)

  useEffect(() => {
    return () => {
      transcriberRef.current?.dispose()
      transcriberRef.current = null
    }
  }, [])

  const reset = (): void => {
    setStage(null)
    setProgress(null)
  }

  const transcribe = async (
    blob: Blob,
    config: Config,
    signal: AbortSignal,
    active: () => boolean,
  ): Promise<string> => {
    const transcriber = transcriberRef.current ?? new DictationTranscriber()
    transcriberRef.current = transcriber
    setStage('loading')
    setProgress(null)
    try {
      return await transcriber.transcribe(blob, config, {
        signal,
        onProgress: (info) => {
          if (!active()) return
          if (typeof info.progress === 'number' && Number.isFinite(info.progress)) {
            setProgress(Math.max(0, Math.min(100, info.progress)))
          }
        },
        onReady: () => {
          if (!active()) return
          setStage('transcribing')
          setProgress(null)
        },
      })
    } finally {
      if (active()) reset()
    }
  }

  return { stage, progress, transcribe, reset }
}
