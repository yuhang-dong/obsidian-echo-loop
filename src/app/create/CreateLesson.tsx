import * as React from 'react'
import { useRef, useState } from 'react'
import type { Config } from '../../types'
import { makeChat } from '../../platform/llm'
import { CreateForm } from './CreateForm'
import { ProcessingView } from './ProcessingView'
import { prepareDraft } from './prepare'
import type { CreateProgress, DraftLesson } from './types'

interface Props {
  getConfig: () => Config
  getApiKey: () => string
  onPrepared: (draft: DraftLesson) => void
  onCancel: () => void
}

export function CreateLesson({ getConfig, getApiKey, onPrepared, onCancel }: Props) {
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState<CreateProgress>({
    stage: 'plan',
    message: '准备中…',
  })

  const submit = async (): Promise<void> => {
    if (busyRef.current) return
    if (text.trim() === '' && file === null) {
      setError('请粘贴英文文稿，或上传一个音频文件')
      return
    }
    const apiKey = getApiKey().trim()
    if (apiKey === '') {
      setError('先在 Obsidian 设置 → English Learning 里填 API key：建课需要模型切句和翻译')
      return
    }

    busyRef.current = true
    setBusy(true)
    setError('')
    setProgress({ stage: file === null ? 'plan' : 'decode', message: '准备中…' })
    const config = { ...getConfig() }
    try {
      const draft = await prepareDraft({
        config,
        chat: makeChat(apiKey, config),
        input: { title, text, file },
        onProgress: setProgress,
      })
      onPrepared(draft)
    } catch (failure) {
      busyRef.current = false
      setError(failure instanceof Error ? failure.message : String(failure))
      setBusy(false)
    }
  }

  return (
    <div className="el-page">
      <header className="el-topbar">
        <div>
          <h1 className="el-title">{busy ? '正在准备课程' : '新建课程'}</h1>
          <p className="el-subtitle">
            {busy ? '请稍候，完成后会进入逐句确认。' : '文稿、音频，或两者一起。'}
          </p>
        </div>
        {!busy && (
          <div className="el-actions">
            <button className="el-btn el-btn--ghost" onClick={onCancel}>
              ← 课程库
            </button>
          </div>
        )}
      </header>

      {busy ? (
        <ProcessingView progress={progress} />
      ) : (
        <CreateForm
          title={title}
          text={text}
          file={file}
          error={error}
          busy={busy}
          onTitleChange={setTitle}
          onTextChange={setText}
          onFileChange={setFile}
          onSubmit={() => {
            void submit()
          }}
          onCancel={onCancel}
        />
      )}
    </div>
  )
}
