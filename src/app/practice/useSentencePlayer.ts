import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { Lesson } from '../../types'

export interface SentencePlayer {
  audioRef: RefObject<HTMLAudioElement>
  /** Play one sentence range at the current speed; a repeat restarts it. */
  play: (index: number) => void
  /** Play an arbitrary start/end range, e.g. one listening cut. */
  playRange: (start: number, end: number) => void
  stop: () => void
  onTimeUpdate: () => void
}

/**
 * Owns the shared <audio> element for a practice. The sentence range is kept in
 * a ref instead of state: timeupdate fires several times a second, and only the
 * pause at the range end matters.
 */
export function useSentencePlayer(lesson: Lesson, rate: number): SentencePlayer {
  const audioRef = useRef<HTMLAudioElement>(null)
  const rangeRef = useRef<{ end: number } | null>(null)

  useEffect(() => {
    const audio = audioRef.current
    if (audio !== null) audio.playbackRate = rate
  }, [rate])

  const playRange = (start: number, end: number): void => {
    const audio = audioRef.current
    if (audio === null || end <= start) return
    rangeRef.current = { end }
    audio.currentTime = start
    audio.playbackRate = rate
    void audio.play().catch(() => undefined)
  }

  const play = (index: number): void => {
    const sentence = lesson.sentences[index]
    if (sentence === undefined) return
    playRange(sentence.start, sentence.end)
  }

  const stop = (): void => {
    audioRef.current?.pause()
  }

  const onTimeUpdate = (): void => {
    const audio = audioRef.current
    const range = rangeRef.current
    if (audio === null || range === null) return
    if (audio.currentTime >= range.end) {
      audio.pause()
      rangeRef.current = null
    }
  }

  return { audioRef, play, playRange, stop, onTimeUpdate }
}
