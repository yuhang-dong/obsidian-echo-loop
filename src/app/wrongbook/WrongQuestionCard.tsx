import * as React from 'react'
import type { Config } from '../../types'
import type { TranslateFeedback } from '../../core/practice/translate'
import { isChoiceQuestion } from '../../core/wrongbook/questionTypes'
import type { WrongQuestion, WrongQuestionKind } from '../../core/wrongbook/questionTypes'
import { gradeQuestion } from '../../core/wrongbook/grading'
import { WrongAudioPlayer } from './WrongAudioPlayer'
import { WrongQuestionFeedback } from './WrongQuestionFeedback'
import { WrongCardContext } from './WrongCardContext'
import { WrongQuestionInput } from './WrongQuestionInput'
import { ChoiceOptions } from '../practice/ChoiceOptions'

interface Props {
  cardContent: string
  question: WrongQuestion
  position: number
  total: number
  trained: number
  selected: number | null
  input: string
  checked: boolean
  checking: boolean
  translateFeedback: TranslateFeedback | null
  nextLabel: string
  remaining: number
  /** Learn mode shows the train +1 shortcut; test mode decides at batch end. */
  canTrain: boolean
  busy: boolean
  error: string
  getConfig: () => Config
  onSelect: (index: number) => void
  onInput: (value: string) => void
  onCheck: () => void
  onNext: () => void
  onTrain: () => void
  onAddCard: (content: string) => Promise<boolean>
}

const KIND_LABEL: Record<WrongQuestionKind, string> = {
  choice: '选择',
  listening: '听力',
  fill: '填空',
  translate: '中译英',
  correct: '改错',
  dictation: '听写',
}

function placeholderFor(question: WrongQuestion): string {
  switch (question.kind) {
    case 'fill':
      return '只写空格里的词或短语'
    case 'translate':
      return '写完整的英文句子'
    case 'correct':
      return '直接改原句里的错误'
    case 'dictation':
      return '听录音，写出整句'
    default:
      return ''
  }
}

/** The question, its answer control, then the immediate answer and explanation. */
export function WrongQuestionCard({
  cardContent,
  question,
  position,
  total,
  trained,
  selected,
  input,
  checked,
  checking,
  translateFeedback,
  nextLabel,
  remaining,
  canTrain,
  busy,
  error,
  getConfig,
  onSelect,
  onInput,
  onCheck,
  onNext,
  onTrain,
  onAddCard,
}: Props) {
  const choice = isChoiceQuestion(question)
  const correct =
    checked &&
    (question.kind === 'translate'
      ? translateFeedback?.verdict === 'pass'
      : gradeQuestion(question, { selected, text: input }))
  const canCheck = choice ? selected !== null : input.trim() !== ''

  return (
    <article className="el-learn-card" aria-busy={checking}>
      <header className="el-learn-card__head">
        <div>
          <p className="el-learn-card__eyebrow">AI 训练题 · {KIND_LABEL[question.kind]}</p>
          <h2 className="el-learn-card__title">
            第 {position} 题 / 本批 {total} 题
          </h2>
        </div>
        <span className="el-chip">已训练 {trained} 次</span>
      </header>

      <div className="el-learn-question__prompt">
        <p className="el-learn-question__label">{question.prompt}</p>
        {question.stem !== '' &&
          question.kind !== 'dictation' &&
          question.kind !== 'correct' && (
            <p className="el-learn-question__stem">{question.stem}</p>
          )}
      </div>

      {question.kind === 'listening' && (
        <WrongAudioPlayer key={position} text={question.audioText} getConfig={getConfig} />
      )}
      {question.kind === 'dictation' && (
        <WrongAudioPlayer key={position} text={question.audioText} getConfig={getConfig} />
      )}

      {choice ? (
        <ChoiceOptions
          options={question.options}
          answer={question.answer}
          selected={selected}
          checked={checked}
          locked={checking}
          onSelect={onSelect}
        />
      ) : (
        <WrongQuestionInput
          value={input}
          disabled={checked || checking}
          placeholder={placeholderFor(question)}
          label={question.kind === 'correct' ? '在原句上改' : '你的答案'}
          onChange={onInput}
          onCheck={onCheck}
        />
      )}

      {checked && (
        <WrongQuestionFeedback
          question={question}
          input={input}
          correct={correct}
          translateFeedback={translateFeedback}
          onAddCard={onAddCard}
        />
      )}
      {checked && <WrongCardContext key={position} content={cardContent} />}

      <footer className="el-learn-card__foot">
        <p className="el-hint">
          {checking
            ? '模型正在批改这句翻译…'
            : checked
              ? remaining > 0
                ? `本批还剩 ${remaining} 题`
                : '本批最后一题'
              : choice
                ? '选一个答案，检查后立即判分并显示解析。'
                : question.kind === 'translate'
                  ? '写完答案后交给模型批改；批改会用到这道题的必用表达。'
                  : '写完答案后检查，立即判分并显示参考答案。'}
        </p>
        <div className="el-learn-card__actions">
          {checked && canTrain && (
            <button type="button" className="el-btn" disabled={busy} onClick={onTrain}>
              {busy ? '正在记录…' : '训练 +1 · 下一张'}
            </button>
          )}
          <button
            type="button"
            className="el-btn el-btn--primary"
            disabled={checking || (!checked && !canCheck)}
            onClick={checked ? onNext : onCheck}
          >
            {checking ? '批改中…' : checked ? nextLabel : '检查'}
          </button>
        </div>
      </footer>
      {error !== '' && (
        <p className="el-error" role="alert">
          {error}
        </p>
      )}
    </article>
  )
}
