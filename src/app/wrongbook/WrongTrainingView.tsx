import * as React from 'react'
import { useState } from 'react'
import type { Config } from '../../types'
import type { WrongCard } from '../../core/wrongbook/cards'
import { WrongBatchEnd } from './WrongBatchEnd'
import { WrongCardContext } from './WrongCardContext'
import { WrongQuestionCard } from './WrongQuestionCard'
import { useWrongTraining } from './useWrongTraining'

interface Props {
  card: WrongCard
  getConfig: () => Config
  getApiKey: () => string
  hasApiKey: boolean
  openSettings: () => void
  /** Last write failure from the whiteboard file, if any. */
  writeError: string
  onMaster: (id: string) => Promise<boolean>
  onMastered: () => void
}

/**
 * Everything after the study step: generation states, one question at a time,
 * and the batch end. Questions quit the page with the component.
 */
export function WrongTrainingView({
  card,
  getConfig,
  getApiKey,
  hasApiKey,
  openSettings,
  writeError,
  onMaster,
  onMastered,
}: Props) {
  const training = useWrongTraining(card.content, getConfig, getApiKey)
  const [mastering, setMastering] = useState(false)
  const [masterError, setMasterError] = useState('')

  const master = async (): Promise<void> => {
    if (mastering) return
    setMastering(true)
    setMasterError('')
    try {
      if (await onMaster(card.id)) {
        onMastered()
        return
      }
      // The whiteboard hook records the concrete write error; it is shown
      // through `writeError` in the card, not duplicated here.
    } catch (failure) {
      setMasterError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      setMastering(false)
    }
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
            正在根据这张错题出 3 道题…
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
    return (
      <WrongBatchEnd
        card={card}
        results={training.results}
        mastering={mastering}
        masterError={masterError || writeError}
        onMore={training.more}
        onMaster={() => void master()}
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
      checked={training.checked}
      nextLabel={remaining > 0 ? '下一题 →' : '本批做完 →'}
      remaining={remaining}
      mastering={mastering}
      masterError={masterError || writeError}
      getConfig={getConfig}
      onSelect={training.select}
      onCheck={training.check}
      onNext={training.next}
      onMaster={() => void master()}
    />
  )
}
