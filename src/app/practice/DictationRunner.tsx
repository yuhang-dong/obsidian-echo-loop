import { useEffect, useRef, useState } from 'react'
import type { Attempt } from '../../types'
import { diff } from '../../core/diff'
import {
  appendTranscript,
  normalizePlaybackRate,
  stepIndex,
} from '../../core/practice/dictation'
import { PracticeLayout } from './PracticeLayout'
import { DictationCard } from './DictationCard'
import { usePracticeRun } from './usePracticeRun'
import { useDictationShortcuts } from './useDictationShortcuts'
import { useSentencePlayer } from './useSentencePlayer'
import { EMPTY_DRAFT, applyCheck } from './dictationState'
import type { DictationDraft } from './dictationState'
import type { PracticeRunnerProps } from './types'

/**
 * Dictation: one sentence per card. The learner can replay, slow the audio,
 * type or append speech, and check the same sentence as often as needed;
 * previous/next keep every sentence's draft instead of throwing it away.
 */
export function DictationRunner({
  lesson,
  store,
  getConfig,
  practice,
  resume,
  onBack,
}: PracticeRunnerProps) {
  const total = lesson.sentences.length
  const startAt = Math.max(0, Math.min(resume?.cursor ?? 0, total - 1))
  const [index, setIndex] = useState(startAt)
  const [drafts, setDrafts] = useState<Record<number, DictationDraft>>({})
  const [rate, setRate] = useState(() => store.loadPlaybackRate())
  const [saveFailed, setSaveFailed] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  const scrollToResult = useRef(false)
  const firstRender = useRef(true)
  const finishing = useRef(false)
  const pending = useRef<Promise<void>>(Promise.resolve())
  const cursor = useRef(startAt)
  const run = usePracticeRun({ store, lesson, kind: 'dictation', resume })
  const sentence = lesson.sentences[index]
  const draft = drafts[index] ?? EMPTY_DRAFT
  const hasAudio = lesson.audio !== undefined && sentence.end > sentence.start
  const player = useSentencePlayer(lesson, rate)

  // Focus the answer on a desktop sentence change, but never on mount and
  // never on a coarse pointer: the phone keyboard would cover the card while
  // the learner is still listening to the new sentence.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    if (window.matchMedia('(pointer: coarse)').matches) return
    inputRef.current?.focus()
  }, [index])

  const updateDraft = (change: Partial<DictationDraft>): void => {
    setDrafts((previous) => ({
      ...previous,
      [index]: { ...(previous[index] ?? EMPTY_DRAFT), ...change },
    }))
  }

  /** Read the latest draft inside the updater so a slow transcript cannot
      overwrite text typed while Whisper was finishing. */
  const appendToDraft = (text: string): void => {
    setDrafts((previous) => {
      const current = previous[index] ?? EMPTY_DRAFT
      return {
        ...previous,
        [index]: { ...current, input: appendTranscript(current.input, text) },
      }
    })
  }

  /** Persist the resume cursor, including "next sentence" after a check. */
  const markCursor = (value: number): void => {
    const next = Math.min(Math.max(value, 0), total)
    if (next === cursor.current) return
    cursor.current = next
    run.advance(next)
  }

  const record = (attempt: Attempt): void => {
    pending.current = pending.current.then(async () => {
      try {
        await store.appendAttempt(lesson.id, attempt)
        setSaveFailed(false)
      } catch {
        // The answer is already on screen; a failed write must not block practice.
        setSaveFailed(true)
      }
    })
  }

  const check = (): void => {
    if (draft.input.trim() === '') return
    const outcome = diff(sentence.en, draft.input)
    scrollToResult.current = true
    updateDraft(applyCheck(draft, outcome))
    markCursor(index + 1)
    record({
      kind: 'dictation',
      runId: run.runId,
      at: new Date().toISOString(),
      index,
      input: draft.input,
      accuracy: outcome.accuracy,
      ops: outcome.ops,
    })
  }

  // On a phone the result appears below the keyboard line; bring it into view
  // after a check without scrolling when navigating to an old sentence.
  useEffect(() => {
    if (!scrollToResult.current) return
    scrollToResult.current = false
    if (!window.matchMedia('(pointer: coarse)').matches) return
    resultRef.current?.scrollIntoView({ block: 'nearest' })
  }, [draft.checks])

  const reveal = (): void => {
    if (draft.revealed) return
    updateDraft({ revealed: true })
    record({
      kind: 'dictation',
      runId: run.runId,
      at: new Date().toISOString(),
      index,
      input: '',
      accuracy: 0,
      ops: [],
      revealed: true,
    })
  }

  const goTo = (target: number): void => {
    const next = stepIndex(target, 0, total)
    if (next === index) return
    player.stop()
    markCursor(next)
    setIndex(next)
  }

  const nextStep = (): void => {
    if (index + 1 < total) {
      goTo(index + 1)
      return
    }
    if (finishing.current) return
    finishing.current = true
    void Promise.all([pending.current, run.finish()]).then(onBack)
  }

  const leave = (): void => {
    if (finishing.current) return
    finishing.current = true
    void Promise.all([pending.current, run.flush()]).then(onBack)
  }

  const changeRate = (next: number): void => {
    setRate(next)
    store.savePlaybackRate(next)
  }

  const { onKeyDown } = useDictationShortcuts({
    replay: () => player.play(index),
    previous: () => goTo(index - 1),
    next: nextStep,
  })

  return (
    <PracticeLayout
      practice={practice}
      status={`第 ${index + 1} / ${total} 句`}
      onBack={leave}
    >
      <div className="el-stage" onKeyDown={onKeyDown}>
        <DictationCard
          sentence={sentence}
          draft={draft}
          index={index}
          total={total}
          hasAudio={hasAudio}
          rate={rate}
          canPrev={index > 0}
          isLast={index + 1 >= total}
          inputRef={inputRef}
          resultRef={resultRef}
          getConfig={getConfig}
          onInput={(value) => updateDraft({ input: value })}
          onTranscript={appendToDraft}
          onCheck={check}
          onReveal={reveal}
          onPlay={() => player.play(index)}
          onRate={changeRate}
          onPrev={() => goTo(index - 1)}
          onNext={nextStep}
          onRecordStart={player.stop}
        />
      </div>

      {(saveFailed || run.failed) && (
        <p className="el-hint">练习进度没有保存成功，本次仍可继续。</p>
      )}

      {lesson.audio !== undefined && (
        <audio
          ref={player.audioRef}
          src={store.resourceUrl(lesson.audio)}
          preload="metadata"
          onTimeUpdate={player.onTimeUpdate}
        />
      )}
    </PracticeLayout>
  )
}
