import * as React from 'react'
import type { WrongCard } from '../../core/wrongbook/cards'

interface Props {
  card: WrongCard
  results: boolean[]
  mastering: boolean
  masterError: string
  onMore: () => void
  onMaster: () => void
}

/** A finished batch: ask the model for more, or mark this card mastered. */
export function WrongBatchEnd({
  card,
  results,
  mastering,
  masterError,
  onMore,
  onMaster,
}: Props) {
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
        <span className="el-chip">本批 {results.length} / {results.length}</span>
      </div>

      <div className="el-learn-actions">
        <button
          type="button"
          className="el-learn-action el-learn-action--primary"
          disabled={mastering}
          onClick={onMore}
        >
          <span className="el-learn-action__title">＋ 再出 3 题</span>
          <span className="el-learn-action__meta">调用模型 · 同一张错题</span>
        </button>
        <button
          type="button"
          className="el-learn-action"
          disabled={mastering}
          onClick={onMaster}
        >
          <span className="el-learn-action__title">
            {mastering ? '正在记录…' : '已掌握 · 训练 +1'}
          </span>
          <span className="el-learn-action__meta">卡片留在白板 · 进入下一张</span>
        </button>
      </div>

      {masterError !== '' && (
        <p className="el-error" role="alert">
          {masterError}
        </p>
      )}
    </article>
  )
}
