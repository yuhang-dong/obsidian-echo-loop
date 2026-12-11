import * as React from 'react'
import type { Sentence } from '../../types'
import type { TranslateDraft } from './translateState'
import { TranslateResult } from './TranslateResult'

interface Props {
  sentence: Sentence
  draft: TranslateDraft
  position: number
  total: number
  canPrev: boolean
  isLast: boolean
  busy: boolean
  error: string
  adding: boolean
  addError: string
  hasApiKey: boolean
  inputRef: React.RefObject<HTMLTextAreaElement>
  resultRef: React.RefObject<HTMLDivElement>
  onChange: (value: string) => void
  onCheck: () => void
  onAddToBoard: () => void
  onAsk: () => void
  onPrev: () => void
  onNext: () => void
  onOpenSettings: () => void
}

/**
 * One sentence as a card: the Chinese prompt on top, the English attempt
 * below, then the model's notes. No audio and no answer key before checking —
 * the prompt is the whole question.
 */
export function TranslateCard({
  sentence,
  draft,
  position,
  total,
  canPrev,
  isLast,
  busy,
  error,
  adding,
  addError,
  hasApiKey,
  inputRef,
  resultRef,
  onChange,
  onCheck,
  onAddToBoard,
  onAsk,
  onPrev,
  onNext,
  onOpenSettings,
}: Props) {
  const checked = draft.feedback !== null
  const percent = Math.round(((position + 1) / Math.max(total, 1)) * 100)

  return (
    <article className="el-card el-sentence-card" aria-labelledby="el-sentence-counter">
      <header className="el-sentence-card__head">
        <p className="el-sentence-card__counter" id="el-sentence-counter">
          第 <strong className="el-sentence-card__number">{position + 1}</strong> 句
          <span className="el-sentence-card__of"> / {total}</span>
        </p>
        {draft.checks > 0 && (
          <div className="el-sentence-card__chips">
            <span className="el-chip">已检查 {draft.checks} 次</span>
          </div>
        )}
      </header>

      <div
        className="el-progressbar el-progressbar--sentence"
        role="progressbar"
        aria-label="中译英进度"
        aria-valuemin={1}
        aria-valuemax={Math.max(total, 1)}
        aria-valuenow={position + 1}
      >
        <div className="el-progressbar__fill" style={{ width: `${percent}%` }} />
      </div>

      <p className="el-prompt el-prompt--zh">{sentence.zh}</p>

      <div className="el-field">
        <label className="el-field__label" htmlFor={`el-translate-${position}`}>
          用英文写出来
        </label>
        <textarea
          ref={inputRef}
          id={`el-translate-${position}`}
          className="el-textarea el-answer"
          rows={3}
          placeholder="用你自己的写法，不必和某一种译文一致"
          value={draft.input}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              onCheck()
            }
          }}
        />
      </div>

      <p className="el-hint">
        <span className="el-sentence-card__shortcut--desktop">
          ⌘/Ctrl + Enter 检查。写法和参考不一样没关系，只挑语法和漏掉的意思。
        </span>
        <span className="el-sentence-card__shortcut--mobile">
          写法和参考不一样没关系，只挑语法和漏掉的意思。
        </span>
      </p>

      {!hasApiKey && (
        <div className="el-translate__setup">
          <p className="el-hint">中译英要模型批改，先在这台设备填一个 API key。</p>
          <button type="button" className="el-btn el-btn--ghost" onClick={onOpenSettings}>
            去设置
          </button>
        </div>
      )}

      {error !== '' && (
        <p className="el-error" role="alert">
          {error}
        </p>
      )}

      {checked && draft.feedback !== null && (
        <div className="el-sentence-card__result" ref={resultRef}>
          <TranslateResult
            sentence={sentence}
            draft={draft}
            feedback={draft.feedback}
            adding={adding}
            addError={addError}
            onAdd={onAddToBoard}
            onAsk={onAsk}
          />
        </div>
      )}

      <footer className="el-sentence-card__actions">
        <button
          type="button"
          className="el-btn el-btn--ghost"
          onClick={onPrev}
          disabled={!canPrev}
        >
          上一句
        </button>
        <div className="el-sentence-card__primary">
          <button
            type="button"
            className="el-btn el-btn--primary"
            onClick={onCheck}
            disabled={busy || draft.input.trim() === '' || !hasApiKey}
          >
            {busy ? '批改中…' : checked ? '重新检查' : '检查这句'}
          </button>
          <button type="button" className="el-btn" onClick={onNext}>
            {isLast ? '完成' : '下一句'}
          </button>
        </div>
      </footer>

    </article>
  )
}
