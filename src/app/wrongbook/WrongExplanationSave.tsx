import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import { explanationCardText } from '../../core/wrongbook/explanationCard'
import type { WrongQuestion } from '../../core/wrongbook/questionTypes'

interface Props {
  question: WrongQuestion
  /** Resolves true after the card is written; a false result means the board failed to save. */
  onAdd: (content: string) => Promise<boolean>
}

type Status = 'idle' | 'adding' | 'added'

/** Save the current question's explanation as its own learning card. */
export function WrongExplanationSave({ question, onAdd }: Props) {
  const [status, setStatus] = useState<Status>('idle')
  const aliveRef = useRef(true)

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  if (explanationCardText(question) === '') return null

  const add = (): void => {
    if (status !== 'idle') return
    setStatus('adding')
    void onAdd(explanationCardText(question))
      .then((saved) => {
        if (aliveRef.current) setStatus(saved ? 'added' : 'idle')
      })
      .catch(() => {
        if (aliveRef.current) setStatus('idle')
      })
  }

  if (status === 'added') {
    return (
      <p className="el-learn-feedback__added" role="status">
        这条解析已加入错题本
      </p>
    )
  }

  return (
    <button
      type="button"
      className="el-learn-feedback__add"
      disabled={status === 'adding'}
      onClick={add}
    >
      {status === 'adding' ? '正在加入…' : '把解析加入错题本'}
    </button>
  )
}
