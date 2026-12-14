import * as React from 'react'
import type { Config } from '../../types'
import type { WrongQuestion } from '../../core/wrongbook/questions'
import { WrongAudioPlayer } from './WrongAudioPlayer'
import { WrongCardContext } from './WrongCardContext'
import { WrongQuestionOptions } from './WrongQuestionOptions'

interface Props {
  cardContent: string
  question: WrongQuestion
  position: number
  total: number
  trained: number
  selected: number | null
  checked: boolean
  nextLabel: string
  remaining: number
  mastering: boolean
  masterError: string
  getConfig: () => Config
  onSelect: (index: number) => void
  onCheck: () => void
  onNext: () => void
  onMaster: () => void
}

const KIND_LABEL = { choice: '选择', listening: '听力' } as const

/** The question, its options, then the immediate answer and explanation. */
export function WrongQuestionCard({
  cardContent,
  question,
  position,
  total,
  trained,
  selected,
  checked,
  nextLabel,
  remaining,
  mastering,
  masterError,
  getConfig,
  onSelect,
  onCheck,
  onNext,
  onMaster,
}: Props) {
  const correct = checked && selected === question.answer

  return (
    <article className="el-learn-card">
      <header className="el-learn-card__head">
        <div>
          <p className="el-learn-card__eyebrow">AI 训练题 · {KIND_LABEL[question.kind]}</p>
          <h2 className="el-learn-card__title">
            第 {position} 题 / 本批 {total} 题
          </h2>
        </div>
        <span className="el-chip">已训练 {trained} 次</span>
      </header>

      <WrongCardContext content={cardContent} />

      <div className="el-learn-question__prompt">
        <p className="el-learn-question__label">{question.prompt}</p>
        {question.stem !== '' && <p className="el-learn-question__stem">{question.stem}</p>}
      </div>

      {question.kind === 'listening' && (
        <WrongAudioPlayer key={position} text={question.audioText} getConfig={getConfig} />
      )}

      <WrongQuestionOptions
        options={question.options}
        answer={question.answer}
        selected={selected}
        checked={checked}
        onSelect={onSelect}
      />

      {checked && selected !== null && (
        <div
          className={`el-learn-feedback${correct ? ' is-correct' : ' is-wrong'}`}
          role="status"
        >
          <div className="el-learn-feedback__head">
            <span className="el-learn-feedback__dot" aria-hidden="true" />
            <strong>{correct ? '答对了' : '答错了'}</strong>
            <span className="el-learn-feedback__note">检查后立刻判分</span>
          </div>
          <p className="el-learn-feedback__text">
            正确答案 {String.fromCharCode(65 + question.answer)}.{' '}
            {question.options[question.answer]}
          </p>
          {question.explanation !== '' && (
            <p className="el-learn-feedback__text">{question.explanation}</p>
          )}
        </div>
      )}

      <footer className="el-learn-card__foot">
        <p className="el-hint">
          {checked
            ? remaining > 0
              ? `本批还剩 ${remaining} 题`
              : '本批最后一题'
            : '选一个答案，检查后立即判分并显示解析。'}
        </p>
        <div className="el-learn-card__actions">
          {checked && (
            <button type="button" className="el-btn" disabled={mastering} onClick={onMaster}>
              {mastering ? '正在记录…' : '已掌握 · 训练 +1'}
            </button>
          )}
          <button
            type="button"
            className="el-btn el-btn--primary"
            disabled={!checked && selected === null}
            onClick={checked ? onNext : onCheck}
          >
            {checked ? nextLabel : '检查'}
          </button>
        </div>
      </footer>
      {masterError !== '' && (
        <p className="el-error" role="alert">
          {masterError}
        </p>
      )}
    </article>
  )
}
