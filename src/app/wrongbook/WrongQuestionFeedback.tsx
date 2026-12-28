import * as React from 'react'
import type { TranslateFeedback } from '../../core/practice/translate'
import { questionAnswers } from '../../core/wrongbook/grading'
import { isChoiceQuestion } from '../../core/wrongbook/questionTypes'
import type { WrongQuestion } from '../../core/wrongbook/questionTypes'
import { WrongExplanationSave } from './WrongExplanationSave'

interface Props {
  question: WrongQuestion
  input: string
  correct: boolean
  translateFeedback: TranslateFeedback | null
  onAddCard: (content: string) => Promise<boolean>
}

/** Immediate result: answer, required expression, model or local rationale. */
export function WrongQuestionFeedback({
  question,
  input,
  correct,
  translateFeedback,
  onAddCard,
}: Props) {
  const choice = isChoiceQuestion(question)
  const answers = questionAnswers(question)

  return (
    <div className={`el-learn-feedback${correct ? ' is-correct' : ' is-wrong'}`} role="status">
      <div className="el-learn-feedback__head">
        <span className="el-learn-feedback__dot" aria-hidden="true" />
        <strong>
          {correct ? '答对了' : question.kind === 'translate' ? '还需要改一改' : '答错了'}
        </strong>
        <span className="el-learn-feedback__note">
          {question.kind === 'translate' ? '模型批改' : '检查后立刻判分'}
        </span>
      </div>
      <p className="el-learn-feedback__text">
        {choice ? '正确答案' : '参考答案'}：{answers.join(' / ')}
      </p>
      {question.kind === 'translate' && question.mustUse.length > 0 && (
        <p className="el-learn-feedback__text">必须用到：{question.mustUse.join('、')}</p>
      )}
      {question.focus !== '' && (
        <p className="el-learn-feedback__text">考点：{question.focus}</p>
      )}
      {question.kind === 'translate' && translateFeedback !== null ? (
        <>
          {translateFeedback.summary !== '' && (
            <p className="el-learn-feedback__text">{translateFeedback.summary}</p>
          )}
          {translateFeedback.corrected.trim() !== '' &&
            translateFeedback.corrected.trim() !== input.trim() && (
              <p className="el-learn-feedback__text">最小修改：{translateFeedback.corrected}</p>
            )}
          {translateFeedback.issues.map((issue, index) => (
            <p key={`${issue.quote}-${index}`} className="el-learn-feedback__text">
              {issue.type === 'meaning' ? '意思' : '语法'}：
              {issue.quote !== '' ? `「${issue.quote}」` : ''}
              {issue.problem}
              {issue.fix !== '' ? ` → ${issue.fix}` : ''}
            </p>
          ))}
          {question.explanation !== '' &&
            translateFeedback.summary === '' &&
            translateFeedback.issues.length === 0 && (
              <p className="el-learn-feedback__text">{question.explanation}</p>
            )}
        </>
      ) : (
        question.explanation !== '' && (
          <p className="el-learn-feedback__text">{question.explanation}</p>
        )
      )}
      <WrongExplanationSave question={question} onAdd={onAddCard} />
    </div>
  )
}
