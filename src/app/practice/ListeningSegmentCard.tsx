import * as React from 'react'
import type { ListeningSegment } from '../../core/practice/listening'
import { ChoiceOptions } from './ChoiceOptions'

interface Props {
  segment: ListeningSegment
  index: number
  total: number
  isLast: boolean
  playing: boolean
  canPlay: boolean
  durationLabel: string
  selected: number | null
  checked: boolean
  correct: boolean
  onSelect: (index: number) => void
  onCheck: () => void
  onNext: () => void
  onPlay: () => void
  onStop: () => void
}

/** One generated cut: listen, answer its single question, then see why. */
export function ListeningSegmentCard({
  segment,
  index,
  total,
  isLast,
  playing,
  canPlay,
  durationLabel,
  selected,
  checked,
  correct,
  onSelect,
  onCheck,
  onNext,
  onPlay,
  onStop,
}: Props) {
  const { question } = segment
  const correctOption = question.options[question.answer] ?? ''

  return (
    <article className="el-session el-listen" aria-busy={false}>
      <header className="el-session__head">
        <div>
          <p className="el-session__eyebrow">听力理解</p>
          <h2 className="el-session__title">
            第 {index + 1} 段 / 共 {total} 段
          </h2>
        </div>
        <span className="el-chip">{durationLabel}</span>
      </header>

      <div className="el-listen__player">
        <button
          type="button"
          className="el-play el-play--replay"
          disabled={!canPlay}
          aria-pressed={playing}
          onClick={playing ? onStop : onPlay}
        >
          {playing ? '暂停' : '▶ 听这一段'}
        </button>
        {!canPlay && <span className="el-hint">这段音频不完整，无法播放。</span>}
      </div>

      <section className="el-listen__question" aria-label="理解题">
        <h3 className="el-listen__prompt">{question.prompt}</h3>
        <ChoiceOptions
          options={question.options}
          answer={question.answer}
          selected={selected}
          checked={checked}
          onSelect={onSelect}
        />
      </section>

      {checked && (
        <div
          className={`el-listen__result${correct ? ' is-correct' : ' is-wrong'}`}
          role="status"
        >
          <p className="el-listen__result-head">
            <strong>{correct ? '答对了' : '答错了'}</strong>
            {!correct && (
              <span className="el-listen__answer">正确答案：{correctOption}</span>
            )}
          </p>
          {question.explanation !== '' && (
            <p className="el-listen__explanation">{question.explanation}</p>
          )}
          {segment.summary !== '' && (
            <p className="el-listen__summary">本段大意：{segment.summary}</p>
          )}
        </div>
      )}

      <footer className="el-session__foot">
        <button
          type="button"
          className="el-btn el-btn--primary"
          disabled={!checked && selected === null}
          onClick={checked ? onNext : onCheck}
        >
          {checked ? (isLast ? '看结果 →' : '下一段 →') : '检查答案'}
        </button>
      </footer>
    </article>
  )
}
