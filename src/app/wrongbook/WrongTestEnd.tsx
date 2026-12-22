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
  onMaster: () => void
  onSkip: () => void
}

/**
 * A finished test batch. Mastery is offered only after every answer was
 * correct; the learner still confirms it, and a wrong batch never archives.
 */
export function WrongTestEnd({
  card,
  analysis,
  results,
  busy,
  error,
  onMore,
  onMaster,
  onSkip,
}: Props) {
  const correct = results.filter(Boolean).length
  const wrong = results.length - correct
  const allCorrect = results.length > 0 && wrong === 0

  return (
    <article className="el-learn-card">
      <header className="el-learn-card__head">
        <div>
          <p className="el-learn-card__eyebrow">测试</p>
          <h2 className="el-learn-card__title">
            {allCorrect ? '本批全部答对' : `本批 ${results.length} 题做完`}
          </h2>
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

      {allCorrect ? (
        <>
          <div className="el-learn-test__ask">
            <p className="el-learn-test__question">要把这张卡标记为已掌握吗？</p>
            <p className="el-hint">已掌握的卡会移到「已掌握」，不再出现在错题本和逐个学里。</p>
          </div>
          <div className="el-learn-actions">
            <button
              type="button"
              className="el-learn-action el-learn-action--primary"
              disabled={busy}
              onClick={onMaster}
            >
              <span className="el-learn-action__title">
                {busy ? '正在记录…' : '标记为已掌握'}
              </span>
              <span className="el-learn-action__meta">移出错题本 · 放进「已掌握」</span>
            </button>
            <button
              type="button"
              className="el-learn-action"
              disabled={busy}
              onClick={onMore}
            >
              <span className="el-learn-action__title">再测一次</span>
              <span className="el-learn-action__meta">调用模型 · 换一批新题</span>
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="el-learn-test__ask">还没有全部答对，这一张先留在错题本。</p>
          <div className="el-learn-actions">
            <button
              type="button"
              className="el-learn-action el-learn-action--primary"
              disabled={busy}
              onClick={onMore}
            >
              <span className="el-learn-action__title">再测一次</span>
              <span className="el-learn-action__meta">调用模型 · 换一批新题</span>
            </button>
          </div>
        </>
      )}

      <footer className="el-learn-test__skip">
        <button type="button" className="el-btn el-btn--ghost" disabled={busy} onClick={onSkip}>
          {allCorrect ? '先不标记，下一张 →' : '下一张 →'}
        </button>
      </footer>

      {error !== '' && (
        <p className="el-error" role="alert">
          {error}
        </p>
      )}
    </article>
  )
}
