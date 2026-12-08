import * as React from 'react'
import type { Config, Sentence } from '../../types'
import type { DictationDraft } from './dictationState'
import { DictationAnswer } from './DictationAnswer'
import { DictationResult } from './DictationResult'
import { SpeedControl } from './SpeedControl'

interface Props {
  sentence: Sentence
  draft: DictationDraft
  index: number
  total: number
  hasAudio: boolean
  rate: number
  canPrev: boolean
  isLast: boolean
  inputRef: React.RefObject<HTMLTextAreaElement>
  resultRef: React.RefObject<HTMLDivElement>
  getConfig: () => Config
  onInput: (value: string) => void
  /** Spoken text is appended to whatever is already typed. */
  onTranscript: (text: string) => void
  onCheck: () => void
  onReveal: () => void
  onPlay: () => void
  onRate: (rate: number) => void
  onPrev: () => void
  onNext: () => void
  onRecordStart: () => void
}

/**
 * One sentence as a card: listen and type on the front, then read the score and
 * diff underneath without losing the editable answer. The same card is centered
 * on desktop and owns the sticky action row on a phone.
 */
export function DictationCard({
  sentence,
  draft,
  index,
  total,
  hasAudio,
  rate,
  canPrev,
  isLast,
  inputRef,
  resultRef,
  getConfig,
  onInput,
  onTranscript,
  onCheck,
  onReveal,
  onPlay,
  onRate,
  onPrev,
  onNext,
  onRecordStart,
}: Props) {
  const checked = draft.result !== null || draft.revealed
  const stale = draft.result !== null && draft.input !== draft.checkedInput
  const percent = Math.round(((index + 1) / Math.max(total, 1)) * 100)

  return (
    <article className="el-card el-sentence-card" aria-labelledby="el-sentence-counter">
      <header className="el-sentence-card__head">
        <p className="el-sentence-card__counter" id="el-sentence-counter">
          第 <strong className="el-sentence-card__number">{index + 1}</strong> 句
          <span className="el-sentence-card__of"> / {total}</span>
        </p>
        <div className="el-sentence-card__chips">
          {draft.best !== null && (
            <span className="el-chip">最好 {Math.round(draft.best * 100)}%</span>
          )}
          {draft.checks > 0 && <span className="el-chip">已检查 {draft.checks} 次</span>}
          {draft.revealed && <span className="el-chip el-chip--muted">已看答案</span>}
        </div>
      </header>

      <div
        className="el-progressbar el-progressbar--sentence"
        role="progressbar"
        aria-label="听写进度"
        aria-valuemin={1}
        aria-valuemax={Math.max(total, 1)}
        aria-valuenow={index + 1}
      >
        <div className="el-progressbar__fill" style={{ width: `${percent}%` }} />
      </div>

      {hasAudio && (
        <div className="el-sentence-card__listen">
          <button type="button" className="el-play el-play--replay" onClick={onPlay}>
            <span aria-hidden="true">▶</span> 再听一遍
          </button>
          <SpeedControl value={rate} onChange={onRate} />
        </div>
      )}

      {!hasAudio && (
        <p className="el-prompt el-prompt--zh">
          {sentence.zh !== '' ? sentence.zh : '（本句没有中文提示）'}
        </p>
      )}

      <DictationAnswer
        value={draft.input}
        checked={checked}
        inputRef={inputRef}
        index={index}
        getConfig={getConfig}
        onChange={onInput}
        onCheck={onCheck}
        onReveal={onReveal}
        onTranscript={onTranscript}
        onRecordStart={onRecordStart}
      />

      {checked && (
        <div className="el-sentence-card__result" ref={resultRef}>
          <DictationResult
            sentence={sentence}
            result={draft.result}
            checks={draft.checks}
            stale={stale}
          />
        </div>
      )}

      <p className="el-hint el-sentence-card__shortcuts">
        <span className="el-sentence-card__shortcut--desktop">
          {hasAudio
            ? '← → 切换句子，R 再听一遍（焦点不在输入框时）。'
            : '← → 切换句子。'}
        </span>
        <span className="el-sentence-card__shortcut--mobile">
          {hasAudio ? '键盘打开时用底部「↻」重播。' : '用底部的上一句/下一句切换。'}
        </span>
      </p>

      <div className="el-sentence-card__actions">
        {hasAudio && (
          <button
            type="button"
            className="el-btn el-btn--ghost el-sentence-card__replay"
            aria-label="重播本句"
            title="重播本句"
            onClick={onPlay}
          >
            <span aria-hidden="true">↻</span>
          </button>
        )}
        <button
          type="button"
          className="el-btn el-btn--ghost el-sentence-card__prev"
          disabled={!canPrev}
          onClick={onPrev}
        >
          ← 上一句
        </button>
        <div className="el-sentence-card__primary">
          <button
            type="button"
            className={checked ? 'el-btn' : 'el-btn el-btn--primary'}
            disabled={draft.input.trim() === ''}
            onClick={onCheck}
          >
            {draft.checks > 0 ? '再检查' : '检查'}
          </button>
          <button
            type="button"
            className={checked ? 'el-btn el-btn--primary' : 'el-btn'}
            onClick={onNext}
          >
            {isLast ? '完成' : '下一句 →'}
          </button>
        </div>
      </div>
    </article>
  )
}
