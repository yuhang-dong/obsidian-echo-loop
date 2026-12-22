import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { Config } from '../../types'
import { TTS_MODEL } from '../../core/models/catalog'
import { preferredVoice } from '../../core/create/voices'
import { encodeWav } from '../../core/audio/wav'
import { isModelCached, ttsVariant } from '../../platform/speech/cache'
import { TtsClient } from '../../platform/speech/tts'

export interface QuestionAudio {
  audioRef: RefObject<HTMLAudioElement>
  url: string
  loading: boolean
  error: string
  play: () => void
}

const PLAY_FAILED = '音频没播出来，再点一次播放。'

function describe(failure: unknown): string {
  return failure instanceof Error ? failure.message : String(failure)
}

/** WebViews reject a delayed play() outside the tap; the ready clip is reusable. */
function isPlaybackBlocked(failure: unknown): boolean {
  return (
    typeof failure === 'object' &&
    failure !== null &&
    'name' in failure &&
    failure.name === 'NotAllowedError'
  )
}

/**
 * Listening audio is synthesized locally and never reaches the vault.
 *
 * When Kokoro is already cached, synthesis starts as soon as the question is
 * mounted, so pressing play can call play() synchronously in the click handler.
 * WebViews reject a play() that runs after an async synthesis round trip, and
 * waiting for the model after the tap also feels like a failed play. With no
 * cached model the first tap still starts the download/synthesis; if a delayed
 * play is blocked there, the prepared clip simply waits for the next tap.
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

  const synthesize = useCallback(async (): Promise<void> => {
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
      const clip = await client.synthesize(textRef.current, preferredVoice(config.ttsVoice), 1)
      if (!aliveRef.current || run !== runRef.current) return
      const blob = new Blob([encodeWav(clip.audio, clip.sampleRate)], { type: 'audio/wav' })
      const next = URL.createObjectURL(blob)
      if (urlRef.current !== '') URL.revokeObjectURL(urlRef.current)
      urlRef.current = next
      setUrl(next)
      setLoading(false)
      busyRef.current = false
      // The url effect replays only when the learner asked while it was preparing.
    } catch (failure) {
      if (!aliveRef.current || run !== runRef.current) return
      setLoading(false)
      busyRef.current = false
      wantPlayRef.current = false
      setError(`音频准备失败：${describe(failure)}`)
    } finally {
      if (clientRef.current === client) {
        clientRef.current = null
        client.dispose()
      }
    }
  }, [])

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      runRef.current += 1
      clientRef.current?.dispose()
      clientRef.current = null
      audioRef.current?.pause()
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
    audioRef.current?.pause()
    if (urlRef.current !== '') {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = ''
    }
    setUrl('')
    setLoading(false)
    setError('')

    let cancelled = false
    const config = getConfigRef.current()
    void isModelCached(TTS_MODEL, ttsVariant(config.ttsBackend)).then((cached) => {
      if (cancelled || !cached || urlRef.current !== '' || busyRef.current) return
      void synthesize()
    })
    return () => {
      cancelled = true
    }
  }, [text, synthesize])

  useEffect(() => {
    if (url === '' || !wantPlayRef.current) return
    wantPlayRef.current = false
    const audio = audioRef.current
    if (audio === null) return
    const run = runRef.current
    audio.currentTime = 0
    void audio.play().catch((failure: unknown) => {
      if (!aliveRef.current || run !== runRef.current) return
      // A WebView can finish synthesis after the tap's activation expired.
      if (isPlaybackBlocked(failure)) return
      setError(PLAY_FAILED)
    })
  }, [url])

  const play = (): void => {
    const audio = audioRef.current
    if (urlRef.current !== '') {
      if (audio === null) return
      setError('')
      const run = runRef.current
      audio.currentTime = 0
      void audio.play().catch((failure: unknown) => {
        if (!aliveRef.current || run !== runRef.current) return
        setError(PLAY_FAILED)
      })
      return
    }
    if (busyRef.current) {
      wantPlayRef.current = true
      return
    }
    wantPlayRef.current = true
    void synthesize()
  }

  return { audioRef, url, loading, error, play }
}
