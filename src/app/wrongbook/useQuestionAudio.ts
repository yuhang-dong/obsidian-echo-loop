import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { Config } from '../../types'
import { TTS_MODEL } from '../../core/models/catalog'
import { preferredVoice } from '../../core/create/voices'
import { encodeWav } from '../../core/audio/wav'
import { TtsClient } from '../../platform/speech/tts'

export interface QuestionAudio {
  audioRef: RefObject<HTMLAudioElement>
  url: string
  loading: boolean
  error: string
  play: () => void
}

/**
 * Listening audio is synthesized locally only when the learner presses play.
 * The Blob URL and the TTS worker die with the question; nothing reaches the
 * vault. The first press may wait for the Kokoro model to load from cache.
 */
export function useQuestionAudio(text: string, getConfig: () => Config): QuestionAudio {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const urlRef = useRef('')
  const textRef = useRef(text)
  textRef.current = text
  const getConfigRef = useRef(getConfig)
  getConfigRef.current = getConfig
  const clientRef = useRef<TtsClient | null>(null)
  const aliveRef = useRef(true)
  const busyRef = useRef(false)
  const runRef = useRef(0)
  const wantPlayRef = useRef(false)

  const stopAudio = (): void => {
    const audio = audioRef.current
    if (audio !== null) audio.pause()
  }

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      runRef.current += 1
      clientRef.current?.dispose()
      clientRef.current = null
      stopAudio()
      if (urlRef.current !== '') {
        URL.revokeObjectURL(urlRef.current)
        urlRef.current = ''
      }
    }
  }, [])

  useEffect(() => {
    // A new question starts with no audio and no stale in-flight synthesis.
    runRef.current += 1
    busyRef.current = false
    wantPlayRef.current = false
    clientRef.current?.dispose()
    clientRef.current = null
    stopAudio()
    if (urlRef.current !== '') {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = ''
    }
    setUrl('')
    setLoading(false)
    setError('')
  }, [text])

  const synthesize = async (): Promise<void> => {
    if (busyRef.current) return
    busyRef.current = true
    setLoading(true)
    setError('')
    const run = ++runRef.current
    const client = new TtsClient()
    clientRef.current = client
    try {
      const config = getConfigRef.current()
      await client.load(TTS_MODEL, undefined, undefined, config.ttsBackend)
      const clip = await client.synthesize(
        textRef.current,
        preferredVoice(config.ttsVoice),
        1,
      )
      if (!aliveRef.current || run !== runRef.current) return
      const blob = new Blob([encodeWav(clip.audio, clip.sampleRate)], { type: 'audio/wav' })
      const next = URL.createObjectURL(blob)
      if (urlRef.current !== '') URL.revokeObjectURL(urlRef.current)
      urlRef.current = next
      setUrl(next)
      setLoading(false)
      busyRef.current = false
    } catch (failure) {
      if (!aliveRef.current || run !== runRef.current) return
      setLoading(false)
      busyRef.current = false
      wantPlayRef.current = false
      setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      if (clientRef.current === client) {
        clientRef.current = null
        client.dispose()
      }
    }
  }

  const play = (): void => {
    const audio = audioRef.current
    if (urlRef.current !== '') {
      if (audio === null) return
      audio.currentTime = 0
      void audio.play().catch(() => setError('音频没播出来，再点一次播放。'))
      return
    }
    if (busyRef.current) return
    wantPlayRef.current = true
    void synthesize()
  }

  useEffect(() => {
    if (url === '' || !wantPlayRef.current) return
    wantPlayRef.current = false
    const audio = audioRef.current
    if (audio === null) return
    audio.currentTime = 0
    void audio.play().catch(() => setError('音频没播出来，再点一次播放。'))
  }, [url])

  return { audioRef, url, loading, error, play }
}
