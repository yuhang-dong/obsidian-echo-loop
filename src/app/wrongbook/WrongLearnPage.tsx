import * as React from 'react'
import { useState } from 'react'
import type { Config } from '../../types'
import type { WrongCard } from '../../core/wrongbook/cards'
import { WrongStudyView } from './WrongStudyView'
import { WrongTrainingView } from './WrongTrainingView'

interface Props {
  cards: WrongCard[]
  error: string
  getConfig: () => Config
  getApiKey: () => string
  hasApiKey: boolean
  openSettings: () => void
  onMaster: (id: string) => Promise<boolean>
  onExit: () => void
}

type Mode = 'study' | 'training' | 'finished'

/** One card at a time: study it, train with AI, then move to the next card. */
export function WrongLearnPage({
  cards,
  error,
  getConfig,
  getApiKey,
  hasApiKey,
  openSettings,
  onMaster,
  onExit,
}: Props) {
  const [cardIndex, setCardIndex] = useState(0)
  const [mode, setMode] = useState<Mode>('study')
  const total = cards.length
  const card = cards[cardIndex]
  const finished = mode === 'finished' || card === undefined

  const advance = (): void => {
    const next = cardIndex + 1
    if (next < cards.length) {
      setCardIndex(next)
      setMode('study')
    } else {
      setMode('finished')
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
            <span className="el-practice-bar__name">逐个学</span>
          </div>
        </header>
        {error !== '' && (
          <p className="el-error" role="alert">
            {error}
          </p>
        )}
        <div className="el-empty">
          <p>{total === 0 ? '白板是空的。先贴一张错题再来学。' : `${total} 张都学完了。`}</p>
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
          {mode === 'study' ? '← 错题本' : '← 退出学习'}
        </button>
        <div className="el-progress el-practice-bar__status" aria-live="polite">
          <span className="el-practice-bar__name">逐个学</span>
          <span className="el-practice-bar__step">
            第 {cardIndex + 1} 张 / {total}
          </span>
        </div>
      </header>
      {mode === 'study' && (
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
            onStart={() => setMode('training')}
          />
        </>
      )}
      {mode === 'training' && (
        <WrongTrainingView
          key={card.id}
          card={card}
          getConfig={getConfig}
          getApiKey={getApiKey}
          hasApiKey={hasApiKey}
          openSettings={openSettings}
          writeError={error}
          onMaster={onMaster}
          onMastered={advance}
        />
      )}
    </div>
  )
}
