import { useEffect, useRef, useState } from 'react'
import type { Attempt } from '../../types'
import { buildAskContext } from '../../core/practice/askContext'
import { addCards, newCardId } from '../../core/wrongbook/cards'
import { translateCardTexts } from '../../core/wrongbook/cardText'
import { useAskEi } from '../ai/AskEiContext'
import { PracticeLayout } from './PracticeLayout'
import { TranslateCard } from './TranslateCard'
import { EMPTY_TRANSLATE_DRAFT, applyFeedback } from './translateState'
import type { TranslateDraft } from './translateState'
import { usePracticeRun } from './usePracticeRun'
import { useTranslateCheck } from './useTranslateCheck'
import type { PracticeRunnerProps } from './types'

/**
 * 中译英: the Chinese sentence is the prompt, the model judges grammar and
 * coverage. Only sentences that have a translation take part; a lesson with
 * untranslated lines simply skips them, which is why progress counts this
 * mode's own list rather than every sentence.
 */
export function TranslateRunner({
  lesson,
  store,
  practice,
  getConfig,
  getApiKey,
  hasApiKey,
  openSettings,
  resume,
  onBack,
}: PracticeRunnerProps) {
  const indices = practice.indices(lesson)
  const total = indices.length
  const [start] = useState(() => startPosition(indices, resume?.cursor ?? 0))
  const [position, setPosition] = useState(start)
  const [drafts, setDrafts] = useState<Record<number, TranslateDraft>>({})
  const [saveFailed, setSaveFailed] = useState(false)
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  const scrollToResult = useRef(false)
  const firstRender = useRef(true)
  const finishing = useRef(false)
  const pending = useRef<Promise<void>>(Promise.resolve())
  const cursor = useRef(indices[start] ?? 0)
  const run = usePracticeRun({ store, lesson, kind: 'translate', resume })
  const checker = useTranslateCheck(getConfig, getApiKey)
  const askAi = useAskEi()
  const index = indices[position] ?? 0
  const sentence = lesson.sentences[index]
  const draft = drafts[index] ?? EMPTY_TRANSLATE_DRAFT
  const isLast = position + 1 >= total

  // 小EI's quote and conversation belong to one sentence. Moving on (or back)
  // starts a new thread, so no answer about the previous sentence survives.
  useEffect(() => {
    askAi.reset()
  }, [index, askAi.reset])

  // Same rule as dictation: focus the box on a desktop, never on a phone where
  // the keyboard would cover the card the learner is still reading.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    if (window.matchMedia('(pointer: coarse)').matches) return
    inputRef.current?.focus()
  }, [index])

  useEffect(() => {
    if (!scrollToResult.current) return
    scrollToResult.current = false
    if (!window.matchMedia('(pointer: coarse)').matches) return
    resultRef.current?.scrollIntoView({ block: 'nearest' })
  }, [draft.checks])

  const updateInput = (input: string): void => {
    setDrafts((previous) => ({
      ...previous,
      [index]: { ...(previous[index] ?? EMPTY_TRANSLATE_DRAFT), input },
    }))
  }

  /** Remember where to resume; a position past the end completes the pass. */
  const markCursor = (next: number): void => {
    const clamped = Math.min(Math.max(next, 0), lesson.sentences.length)
    if (clamped === cursor.current) return
    cursor.current = clamped
    run.advance(clamped)
  }

  const record = (attempt: Attempt): void => {
    pending.current = pending.current.then(async () => {
      try {
        await store.appendAttempt(lesson.id, attempt)
        setSaveFailed(false)
      } catch {
        // The feedback is already on screen; a failed write must not block it.
        setSaveFailed(true)
      }
    })
  }

  const check = (): void => {
    const answer = draft.input
    if (answer.trim() === '' || checker.busy) return
    void checker.check({ zh: sentence.zh, en: sentence.en, answer }).then((feedback) => {
      if (feedback === null) return
      scrollToResult.current = true
      setDrafts((previous) => ({
        ...previous,
        [index]: applyFeedback(previous[index] ?? EMPTY_TRANSLATE_DRAFT, feedback),
      }))
      markCursor(indices[position + 1] ?? lesson.sentences.length)
      record({
        kind: 'translate',
        runId: run.runId,
        at: new Date().toISOString(),
        index,
        input: answer,
        verdict: feedback.verdict,
        issues: feedback.issues,
        ...(feedback.corrected === '' ? {} : { corrected: feedback.corrected }),
        ...(feedback.summary === '' ? {} : { summary: feedback.summary }),
      })
    })
  }

  /**
   * One issue becomes one card. The same write covers every issue on this
   * sentence, so a multi-error attempt leaves several focused cards behind,
   * never one card carrying all of them. Repeated bodies still move the
   * existing card to the front instead of adding copies.
   */
  const addToBoard = (): void => {
    const feedback = draft.feedback
    if (feedback === null || draft.added > 0 || adding) return
    setAdding(true)
    setAddError('')
    const contents = translateCardTexts({
      zh: sentence.zh,
      en: sentence.en,
      answer: draft.checkedInput,
      feedback,
    })
    void store
      .updateWrongCards((cards) => {
        const taken = new Set(cards.map((card) => card.id))
        const entries = contents.map((content) => {
          const id = newCardId(taken)
          taken.add(id)
          return { id, content }
        })
        return addCards(cards, entries)
      })
      .then((snapshot) => {
        if (snapshot.unreadable) {
          setAddError('白板文件读不出来，这次没有记上。')
          return
        }
        setDrafts((previous) => ({
          ...previous,
          [index]: { ...(previous[index] ?? EMPTY_TRANSLATE_DRAFT), added: contents.length },
        }))
      })
      .catch((failure: unknown) => {
        setAddError(failure instanceof Error ? failure.message : '没有写入白板，再试一次。')
      })
      .finally(() => setAdding(false))
  }

  /** Hand the check on screen to 小EI; nothing is sent until the learner asks. */
  const askAboutFeedback = (): void => {
    const feedback = draft.feedback
    if (feedback === null) return
    askAi.askAbout(
      buildAskContext({
        lessonTitle: lesson.title,
        sentenceIndex: index,
        checkNo: draft.checks,
        zh: sentence.zh,
        reference: sentence.en,
        answer: draft.checkedInput,
        feedback,
      }),
    )
  }

  const goTo = (next: number): void => {
    if (next < 0 || next >= total || next === position) return
    checker.clearError()
    markCursor(indices[next] ?? lesson.sentences.length)
    setPosition(next)
  }

  const nextStep = (): void => {
    if (!isLast) {
      goTo(position + 1)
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

  return (
    <PracticeLayout
      practice={practice}
      status={`第 ${position + 1} / ${total} 句`}
      onBack={leave}
    >
      <div className="el-stage">
        <TranslateCard
          sentence={sentence}
          draft={draft}
          position={position}
          total={total}
          canPrev={position > 0}
          isLast={isLast}
          busy={checker.busy}
          error={checker.error}
          adding={adding}
          addError={addError}
          hasApiKey={hasApiKey}
          inputRef={inputRef}
          resultRef={resultRef}
          onChange={updateInput}
          onCheck={check}
          onAddToBoard={addToBoard}
          onAsk={askAboutFeedback}
          onPrev={() => goTo(position - 1)}
          onNext={nextStep}
          onOpenSettings={openSettings}
        />
      </div>

      {(saveFailed || run.failed) && (
        <p className="el-hint">练习进度没有保存成功，本次仍可继续。</p>
      )}
    </PracticeLayout>
  )
}

/**
 * Resume lands on the first sentence at or after the stored cursor, so a
 * sentence whose translation was removed meanwhile cannot strand the run.
 */
function startPosition(indices: readonly number[], cursor: number): number {
  const found = indices.findIndex((index) => index >= cursor)
  return found === -1 ? 0 : found
}
