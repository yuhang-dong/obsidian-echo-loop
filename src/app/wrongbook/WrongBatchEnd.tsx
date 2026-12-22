import * as React from 'react'
import type { WrongCard } from '../../core/wrongbook/cards'
import type { WrongAnalysis } from '../../core/wrongbook/questionTypes'
import { WrongAnalysisNote } from './WrongAnalysisNote'

interface Props {
  card: WrongCard
  analysis: WrongAnalysis
  results: boolean[]
  busy: boolean
  error: string
  onMore: () => void
  onTrain: () => void
}

/** A finished study batch: ask for more, or record one training and move on. */
export function WrongBatchEnd({ card, analysis, results, busy, error, onMore, onTrain }: Props) {
  const correct = results.filter(Boolean).length
  const wrong = results.length - correct

  return (
    <article className="el-learn-card">
      <header className="el-learn-card__head">
        <div>
          <p className="el-learn-card__eyebrow">AI 训练题</p>
          <h2 className="el-learn-card__title">本批 {results.length} 题做完</h2>
        </div>
        <span className="el-chip">已训练 {card.trained} 次</span>
      </header>

      <div className="el-learn-summary">
        <div>
          <p className="el-learn-summary__label">这一批</p>
          <p className="el-learn-summary__value">
            答对 {correct} 题 · 答错 {wrong} 题
          </p>
        </div>
      </div>

      <WrongAnalysisNote analysis={analysis} />

      <div className="el-learn-actions">
        <button
          type="button"
          className="el-learn-action el-learn-action--primary"
          disabled={busy}
          onClick={onMore}
        >
          <span className="el-learn-action__title">＋ 再出 3 题</span>
          <span className="el-learn-action__meta">调用模型 · 同一张错题</span>
        </button>
        <button
          type="button"
          className="el-learn-action"
          disabled={busy}
          onClick={onTrain}
        >
          <span className="el-learn-action__title">
            {busy ? '正在记录…' : '训练 +1 · 下一张'}
          </span>
          <span className="el-learn-action__meta">卡片留在错题本 · 进入下一张</span>
        </button>
      </div>

      {error !== '' && (
        <p className="el-error" role="alert">
          {error}
        </p>
      )}
    </article>
  )
}
