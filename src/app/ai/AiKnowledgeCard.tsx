import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import { knowledgeCardText } from '../../core/wrongbook/knowledgeCard'
import type { KnowledgePoint, KnowledgeSource } from '../../core/wrongbook/knowledgeCard'

interface Props {
  point: KnowledgePoint
  source: KnowledgeSource | null
  /** Resolves after the card is in the vault; rejects with a learner-facing message. */
  onAdd: (content: string) => Promise<void>
}

type Status = 'idle' | 'adding' | 'added'

/**
 * One proposal inside an assistant message. The card is a preview of the exact
 * markdown that will be written; nothing touches the vault until the learner
 * presses 加入错题本. The source is frozen at mount: dropping the quote or
 * re-checking must not silently change where an existing card came from.
 */
export function AiKnowledgeCard({ point, source, onAdd }: Props) {
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const [sourceAtMount] = useState<KnowledgeSource | null>(source)
  const statusRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (status !== 'added') return
    statusRef.current?.focus()
  }, [status])

  const add = (): void => {
    if (status !== 'idle') return
    const content = knowledgeCardText(point, sourceAtMount)
    if (content === '') {
      setError('这张卡片还不完整，没有加入。')
      return
    }
    setStatus('adding')
    setError('')
    onAdd(content)
      .then(() => setStatus('added'))
      .catch((failure: unknown) => {
        setStatus('idle')
        setError(failure instanceof Error ? failure.message : '没有写进错题本，再试一次。')
      })
  }

  const contrast = point.contrast?.trim() ?? ''

  return (
    <div
      className="el-ai__card"
      role="group"
      aria-label="知识点建议"
      aria-busy={status === 'adding'}
    >
      <p className="el-ai__card-label">知识点</p>
      <p className="el-ai__card-title">{point.title}</p>
      <p className="el-ai__card-rule">{point.rule}</p>
      <p className="el-ai__card-line">例：{point.example}</p>
      {contrast !== '' && <p className="el-ai__card-line">易错：{contrast}</p>}
      {sourceAtMount !== null && sourceAtMount.lessonTitle.trim() !== '' && (
        <p className="el-ai__card-source">
          出自《{sourceAtMount.lessonTitle}》第 {sourceAtMount.sentenceIndex + 1} 句
        </p>
      )}
      {status === 'added' ? (
        <p className="el-ai__card-status" role="status" tabIndex={-1} ref={statusRef}>
          已加入错题本
        </p>
      ) : (
        <button
          type="button"
          className="el-btn el-btn--primary el-ai__card-add"
          disabled={status === 'adding'}
          onClick={add}
        >
          {status === 'adding' ? '正在加入…' : '加入错题本'}
        </button>
      )}
      {error !== '' && (
        <p className="el-ai__card-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
