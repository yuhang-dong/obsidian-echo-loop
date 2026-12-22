import * as React from 'react'
import type { WrongCard } from '../../core/wrongbook/cards'
import { Markdown } from '../Markdown'

interface Props {
  card: WrongCard
  hasApiKey: boolean
  openSettings: () => void
  onStart: () => void
}

/** First step of one card: read the original mistake before training. */
export function WrongStudyView({ card, hasApiKey, openSettings, onStart }: Props) {
  return (
    <article className="el-learn-card">
      <header className="el-learn-card__head">
        <div>
          <p className="el-learn-card__eyebrow">错题</p>
          <h2 className="el-learn-card__title">先看这张错题</h2>
        </div>
        <span className="el-chip">已训练 {card.trained} 次</span>
      </header>

      <div className="el-learn-study">
        <Markdown text={card.content} />
      </div>

      {!hasApiKey && (
        <div className="el-learn-setup">
          <p className="el-hint">小EI 还不能出题，先在这台设备填一个 API key。</p>
          <button type="button" className="el-btn" onClick={openSettings}>
            去设置
          </button>
        </div>
      )}

      <footer className="el-learn-card__foot">
        <p className="el-hint">点开始后会调用模型：先分析错在哪，再出 3 道针对性训练题。</p>
        <div className="el-learn-card__actions">
          <button
            type="button"
            className="el-btn el-btn--primary"
            disabled={!hasApiKey}
            onClick={onStart}
          >
            学完了，开始做题 →
          </button>
        </div>
      </footer>
    </article>
  )
}
