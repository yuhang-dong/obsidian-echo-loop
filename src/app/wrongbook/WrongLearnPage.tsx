import * as React from 'react'
import { useState } from 'react'
import type { Config } from '../../types'
import { sessionQueue } from '../../core/wrongbook/cards'
import type { WrongCard } from '../../core/wrongbook/cards'
import { WrongStudyView } from './WrongStudyView'
import { WrongTrainingView } from './WrongTrainingView'

interface Props {
  mode: 'learn' | 'test'
  cards: WrongCard[]
  error: string
  getConfig: () => Config
  getApiKey: () => string
  hasApiKey: boolean
  openSettings: () => void
  onTrain: (id: string) => Promise<boolean>
  onMaster: (id: string) => Promise<boolean>
  onAddCard: (content: string) => Promise<boolean>
  onExit: () => void
}

type Phase = 'study' | 'training' | 'finished'

const LABEL = { learn: '逐个学', test: '测试' } as const

/**
 * One card at a time. Learning walks least-trained cards first and starts with
 * the original mistake; testing walks most-trained cards first and asks for
 * questions immediately. The queue is a snapshot: marking one card mastered
 * must not shift the next card under the learner's feet.
 */
export function WrongLearnPage({
  mode,
  cards,
  error,
  getConfig,
  getApiKey,
  hasApiKey,
  openSettings,
  onTrain,
  onMaster,
  onAddCard,
  onExit,
}: Props) {
  const [sessionCards] = useState(() => sessionQueue(cards, mode))
  const [cardIndex, setCardIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>(mode === 'test' ? 'training' : 'study')
  const total = sessionCards.length
  const card = sessionCards[cardIndex]
  const finished = phase === 'finished' || card === undefined

  const advance = (): void => {
    const next = cardIndex + 1
    if (next < total) {
      setCardIndex(next)
      setPhase(mode === 'test' ? 'training' : 'study')
    } else {
      setPhase('finished')
    }
  }

  if (finished) {
    return (
      <div className="el-page el-page--practice el-learn-page">
        <header className="el-topbar el-practice-bar">
          <button type="button" className="el-btn el-btn--ghost" onClick={onExit}>
            ← 错题本
          </button>
          <div className="el-progress el-practice-bar__status">
            <span className="el-practice-bar__name">{LABEL[mode]}</span>
          </div>
        </header>
        {error !== '' && (
          <p className="el-error" role="alert">
            {error}
          </p>
        )}
        <div className="el-empty">
          <p>
            {total === 0
              ? `白板是空的。先贴一张错题再来${mode === 'test' ? '测' : '学'}。`
              : `${total} 张都${mode === 'test' ? '测' : '学'}完了。`}
          </p>
          <button type="button" className="el-btn el-btn--primary" onClick={onExit}>
            回到错题本
          </button>
        </div>
      </div>
    )
  }

  const percent = Math.round(((cardIndex + 1) / Math.max(total, 1)) * 100)
  return (
    <div className="el-page el-page--practice el-learn-page">
      <header className="el-topbar el-practice-bar">
        <button type="button" className="el-btn el-btn--ghost" onClick={onExit}>
          {phase === 'study' ? '← 错题本' : mode === 'test' ? '← 退出测试' : '← 退出学习'}
        </button>
        <div className="el-progress el-practice-bar__status" aria-live="polite">
          <span className="el-practice-bar__name">{LABEL[mode]}</span>
          <span className="el-practice-bar__step">
            第 {cardIndex + 1} 张 / {total}
          </span>
        </div>
      </header>
      {phase === 'study' && (
        <>
          <div
            className="el-progressbar el-progressbar--sentence"
            role="progressbar"
            aria-label="逐个学进度"
            aria-valuemin={1}
            aria-valuemax={Math.max(total, 1)}
            aria-valuenow={cardIndex + 1}
          >
            <div className="el-progressbar__fill" style={{ width: `${percent}%` }} />
          </div>
          <WrongStudyView
            card={card}
            hasApiKey={hasApiKey}
            openSettings={openSettings}
            onStart={() => setPhase('training')}
          />
        </>
      )}
      {phase === 'training' && mode === 'test' && !hasApiKey ? (
        <article className="el-learn-card">
          <header className="el-learn-card__head">
            <div>
              <p className="el-learn-card__eyebrow">测试</p>
              <h2 className="el-learn-card__title">先连接一个模型</h2>
            </div>
          </header>
          <p className="el-hint">测试要由模型根据错题出题，先在这台设备填一个 API key。</p>
          <div className="el-learn-card__actions">
            <button type="button" className="el-btn el-btn--primary" onClick={openSettings}>
              去设置
            </button>
          </div>
        </article>
      ) : (
        phase === 'training' && (
          <WrongTrainingView
            key={card.id}
            mode={mode}
            card={card}
            getConfig={getConfig}
            getApiKey={getApiKey}
            hasApiKey={hasApiKey}
            openSettings={openSettings}
            writeError={error}
            onTrain={onTrain}
            onMaster={onMaster}
            onAddCard={onAddCard}
            onAdvance={advance}
          />
        )
      )}
    </div>
  )
}
