import * as React from 'react'
import { useRef, useState } from 'react'
import type { Config } from '../../types'
import { makeChat } from '../../platform/llm'
import { AudioFileField } from './AudioFileField'
import { SourceForm } from './SourceForm'
import { ProcessingView } from './ProcessingView'
import { SetupNotice } from '../setup/SetupNotice'
import { prepareDraft } from './prepare'
import type { CreateProgress, DraftLesson } from './types'

interface Props {
  getConfig: () => Config
  getApiKey: () => string
  hasApiKey: boolean
  onOpenSettings: () => void
  onPrepared: (draft: DraftLesson) => void
  onCancel: () => void
}

export function CreateLesson({
  getConfig,
  getApiKey,
  hasApiKey,
  onOpenSettings,
  onPrepared,
  onCancel,
}: Props) {
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [progress, setProgress] = useState<CreateProgress>({
    stage: 'plan',
    message: '准备中…',
  })
  const abortRef = useRef<AbortController | null>(null)
  const runRef = useRef(0)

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

    const run = runRef.current + 1
    runRef.current = run
    const controller = new AbortController()
    abortRef.current = controller
    busyRef.current = true
    setBusy(true)
    setError('')
    setNotice('')
    setProgress({ stage: file === null ? 'plan' : 'decode', message: '准备中…' })
    const config = { ...getConfig() }
    try {
      const draft = await prepareDraft({
        config,
        chat: makeChat(apiKey, config),
        input: { title, text, file },
        onProgress: setProgress,
        signal: controller.signal,
      })
      if (runRef.current !== run || controller.signal.aborted) return
      onPrepared(draft)
    } catch (failure) {
      if (runRef.current !== run) return
      if (controller.signal.aborted) {
        setNotice('已取消这次处理。')
      } else {
        setError(failure instanceof Error ? failure.message : String(failure))
      }
    } finally {
      if (runRef.current === run) {
        busyRef.current = false
        setBusy(false)
      }
      if (abortRef.current === controller) abortRef.current = null
    }
  }

  const cancel = (): void => {
    const controller = abortRef.current
    if (controller === null) return
    controller.abort()
    busyRef.current = false
    setBusy(false)
    setNotice('已取消这次处理。')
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

      {!busy && !hasApiKey && (
        <SetupNotice variant="create" hasLessons={false} onOpenSettings={onOpenSettings} />
      )}

      <p className="el-hint" role="status">
        {notice}
      </p>

      {busy ? (
        <ProcessingView progress={progress} onCancel={cancel} />
      ) : (
        <SourceForm
          title={title}
          text={text}
          error={error}
          busy={busy}
          submitLabel="开始准备课程"
          canSubmit={!busy && (text.trim() !== '' || file !== null)}
          onTitleChange={setTitle}
          onTextChange={setText}
          onSubmit={() => {
            void submit()
          }}
          onCancel={onCancel}
        >
          <AudioFileField file={file} busy={busy} label="音频 MP3（可选）" onChange={setFile} />
        </SourceForm>
      )}
    </div>
  )
}
