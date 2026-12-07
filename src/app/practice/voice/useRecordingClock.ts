import { useEffect, useRef, useState } from 'react'
import { MAX_RECORDING_SECONDS, RecordingSession } from './recorder'

export interface RecordingClock {
  seconds: number
  level: number
  start: () => void
  stop: () => void
}

/**
 * Drives the recording timer and the live level meter. Kept separate so the
 * dictation state machine stays about phases, not animation frames.
 */
export function useRecordingClock(
  recording: () => RecordingSession | null,
  onLimit: () => void,
): RecordingClock {
  const [seconds, setSeconds] = useState(0)
  const [level, setLevel] = useState(0)
  const timer = useRef<number | null>(null)
  const secondsRef = useRef(0)

  const stop = (): void => {
    if (timer.current !== null) {
      window.clearInterval(timer.current)
      timer.current = null
    }
    setLevel(0)
  }

  const start = (): void => {
    stop()
    secondsRef.current = 0
    setSeconds(0)
    let tick = 0
    timer.current = window.setInterval(() => {
      const session = recording()
      if (session !== null) setLevel(session.readLevel())
      tick += 1
      if (tick % 10 !== 0) return
      secondsRef.current += 1
      setSeconds(secondsRef.current)
      if (secondsRef.current >= MAX_RECORDING_SECONDS) onLimit()
    }, 100)
  }

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearInterval(timer.current)
    }
  }, [])

  return { seconds, level, start, stop }
}
