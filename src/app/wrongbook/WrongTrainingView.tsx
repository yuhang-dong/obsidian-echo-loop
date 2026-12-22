import * as React from 'react'
import { useState } from 'react'
import type { Config } from '../../types'
import type { WrongCard } from '../../core/wrongbook/cards'
import { WrongBatchEnd } from './WrongBatchEnd'
import { WrongCardContext } from './WrongCardContext'
import { WrongQuestionCard } from './WrongQuestionCard'
import { WrongTestEnd } from './WrongTestEnd'
import { useWrongTraining } from './useWrongTraining'

interface Props {
  mode: 'learn' | 'test'
  card: WrongCard
  getConfig: () => Config
  getApiKey: () => string
  hasApiKey: boolean
  openSettings: () => void
  /** Last write failure from the whiteboard file, if any. */
  writeError: string
  /** Learn mode: record one completed training session. */
  onTrain: (id: string) => Promise<boolean>
  /** Test mode: move the card into the mastered archive. */
  onMaster: (id: string) => Promise<boolean>
  onAdvance: () => void
}

/**
 * Everything after the study step: generation states, one question at a time,
 * and the batch end. Questions quit the page with the component.
 */
export function WrongTrainingView({
  mode,
  card,
  getConfig,
  getApiKey,
  hasApiKey,
  openSettings,
  writeError,
  onTrain,
  onMaster,
  onAdvance,
}: Props) {
  const training = useWrongTraining(card.content, getConfig, getApiKey)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const shownError = actionError || writeError || training.checkError

  const run = async (write: (id: string) => Promise<boolean>): Promise<void> => {
    if (busy) return
    setBusy(true)
    setActionError('')
    try {
      if (await write(card.id)) {
        onAdvance()
        return
      }
      // A false result means the whiteboard hook recorded the concrete write
      // error; it is shown through `writeError`, not duplicated here.
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : String(failure))
    }
    setBusy(false)
  }

  if (training.phase === 'loading') {
    return (
      <article className="el-learn-card" aria-busy="true">
        <header className="el-learn-card__head">
          <div>
            <p className="el-learn-card__eyebrow">AI 训练题</p>
            <h2 className="el-learn-card__title">出题中…</h2>
          </div>
          <span className="el-chip">已训练 {card.trained} 次</span>
        </header>
        <WrongCardContext content={card.content} />
        <div className="el-learn-loading">
          <p className="el-learn-loading__text">
            <span className="el-learn-loading__dot" aria-hidden="true" />
            正在先分析错在哪，再出 3 道题…
          </p>
          <span className="el-learn-skeleton" />
          <span className="el-learn-skeleton el-learn-skeleton--short" />
          <span className="el-learn-skeleton el-learn-skeleton--mid" />
        </div>
      </article>
    )
  }

  if (training.phase === 'error') {
    return (
      <article className="el-learn-card">
        <header className="el-learn-card__head">
          <div>
            <p className="el-learn-card__eyebrow">AI 训练题</p>
            <h2 className="el-learn-card__title">这次没生成出来</h2>
          </div>
          <span className="el-chip">已训练 {card.trained} 次</span>
        </header>
        <WrongCardContext content={card.content} />
        <p className="el-error" role="alert">
          {training.error}
        </p>
        <p className="el-hint">不会自动重试；这次失败不会记训练次数。</p>
        <footer className="el-learn-card__foot">
          <p className="el-hint">可以重试，或先回错题本。</p>
          <div className="el-learn-card__actions">
            {!hasApiKey && (
              <button type="button" className="el-btn" onClick={openSettings}>
                去设置
              </button>
            )}
            <button
              type="button"
              className="el-btn el-btn--primary"
              disabled={!hasApiKey}
              onClick={training.retry}
            >
              重试
            </button>
          </div>
        </footer>
      </article>
    )
  }

  if (training.phase === 'batchEnd') {
    return mode === 'test' ? (
      <WrongTestEnd
        card={card}
        analysis={training.analysis}
        results={training.results}
        busy={busy}
        error={shownError}
        onMore={training.more}
        onMaster={() => void run(onMaster)}
        onSkip={onAdvance}
      />
    ) : (
      <WrongBatchEnd
        card={card}
        analysis={training.analysis}
        results={training.results}
        busy={busy}
        error={shownError}
        onMore={training.more}
        onTrain={() => void run(onTrain)}
      />
    )
  }

  if (training.question === null) return null
  const remaining = training.total - (training.questionIndex + 1)
  return (
    <WrongQuestionCard
      cardContent={card.content}
      question={training.question}
      position={training.questionIndex + 1}
      total={training.total}
      trained={card.trained}
      selected={training.selected}
      input={training.input}
      checked={training.checked}
      checking={training.checking}
      translateFeedback={training.translateFeedback}
      nextLabel={remaining > 0 ? '下一题 →' : '本批做完 →'}
      remaining={remaining}
      canTrain={mode === 'learn'}
      busy={busy}
      error={shownError}
      getConfig={getConfig}
      onSelect={training.select}
      onInput={training.setInput}
      onCheck={training.check}
      onNext={training.next}
      onTrain={() => void run(onTrain)}
    />
  )
}
