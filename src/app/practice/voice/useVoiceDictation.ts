import { useEffect, useRef, useState } from 'react'
import type { Config } from '../../../types'
import { RecordingSession, canRecord, microphoneError } from './recorder'
import { useClipTranscriber } from './useClipTranscriber'
import { useRecordingClock } from './useRecordingClock'
import type { VoiceStage } from './useClipTranscriber'

export type VoicePhase = 'idle' | 'requesting' | 'recording' | 'transcribing'

export interface VoiceDictationState {
  supported: boolean
  phase: VoicePhase
  stage: VoiceStage
  seconds: number
  progress: number | null
  error: string
  notice: string
  filled: boolean
  level: number
  start: () => void
  stop: () => void
  cancel: () => void
}

interface Options {
  getConfig: () => Config
  onTranscript: (text: string) => void
  disabled: boolean
  onRecordStart?: () => void
}

/**
 * Records one answer, transcribes it locally with Whisper and hands the text
 * back to the caller. The answer box stays the source of truth: this hook never
 * checks the answer and never writes to the vault.
 */
export function useVoiceDictation({
  getConfig,
  onTranscript,
  disabled,
  onRecordStart,
}: Options): VoiceDictationState {
  const [phase, setPhase] = useState<VoicePhase>('idle')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [filled, setFilled] = useState(false)
  const supported = useRef(canRecord()).current
  const clip = useClipTranscriber()

  const phaseRef = useRef<VoicePhase>('idle')
  const mounted = useRef(true)
  const session = useRef(0)
  const recordingRef = useRef<RecordingSession | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const stopRef = useRef<() => Promise<void>>(async () => undefined)
  const clock = useRecordingClock(
    () => recordingRef.current,
    () => void stopRef.current(),
  )
  const updatePhase = (next: VoicePhase): void => {
    phaseRef.current = next
    if (mounted.current) setPhase(next)
  }

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      session.current += 1
      recordingRef.current?.abort()
      recordingRef.current = null
      abortRef.current?.abort()
    }
    // Refs and setState are stable; cleanup is intentionally unmount-only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const start = async (): Promise<void> => {
    if (!supported || disabled || phaseRef.current !== 'idle') return
    session.current += 1
    const current = session.current
    onRecordStart?.()
    setError('')
    setNotice('')
    setFilled(false)
    clip.reset()
    updatePhase('requesting')

    let recording: RecordingSession
    try {
      recording = await RecordingSession.start()
    } catch (failure) {
      if (!mounted.current || current !== session.current) return
      setError(microphoneError(failure))
      updatePhase('idle')
      return
    }
    if (!mounted.current || current !== session.current) {
      recording.abort()
      return
    }

    recordingRef.current = recording
    updatePhase('recording')
    clock.start()
  }

  const stop = async (): Promise<void> => {
    const recording = recordingRef.current
    if (recording === null || phaseRef.current !== 'recording') return
    const current = session.current
    clock.stop()
    recordingRef.current = null
    updatePhase('transcribing')

    let blob: Blob
    try {
      blob = await recording.stop()
    } catch (failure) {
      if (!mounted.current || current !== session.current) return
      setError(failure instanceof Error ? failure.message : '录音失败，请重试或直接输入。')
      updatePhase('idle')
      return
    }
    if (!mounted.current || current !== session.current) return
    if (blob.size === 0) {
      setError('没有录到声音，请重试或直接输入。')
      updatePhase('idle')
      return
    }

    const controller = new AbortController()
    abortRef.current = controller
    try {
      const text = await clip.transcribe(
        blob,
        getConfig(),
        controller.signal,
        () => mounted.current && current === session.current,
      )
      if (!mounted.current || current !== session.current || controller.signal.aborted) return
      if (text === '') {
        setError('没有识别到语音，请重试或直接输入。')
        return
      }
      onTranscript(text)
      setFilled(true)
    } catch (failure) {
      if (!mounted.current || current !== session.current) return
      const aborted =
        controller.signal.aborted || (failure instanceof DOMException && failure.name === 'AbortError')
      if (aborted) setNotice('已取消语音输入。')
      else setError(failure instanceof Error ? failure.message : '语音转写失败，请重试或直接输入。')
    } finally {
      if (current === session.current) {
        abortRef.current = null
        if (mounted.current) updatePhase('idle')
      }
    }
  }

  const cancel = (): void => {
    session.current += 1
    abortRef.current?.abort()
    abortRef.current = null
    recordingRef.current?.abort()
    recordingRef.current = null
    clock.stop()
    setFilled(false)
    clip.reset()
    if (mounted.current) {
      setNotice('已取消语音输入。')
      updatePhase('idle')
    }
  }

  stopRef.current = stop

  return {
    supported,
    phase,
    stage: clip.stage,
    seconds: clock.seconds,
    progress: clip.progress,
    error,
    notice,
    filled,
    level: clock.level,
    start: () => void start(),
    stop: () => void stop(),
    cancel,
  }
}
