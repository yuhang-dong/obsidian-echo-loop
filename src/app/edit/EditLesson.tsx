import * as React from 'react'
import { useRef, useState } from 'react'
import type { Config, Lesson } from '../../types'
import type { Store } from '../../platform/store'
import { makeChat } from '../../platform/llm'
import { extensionOfPath, mimeForExtension } from '../../core/audio/extension'
import { ProcessingView } from '../create/ProcessingView'
import { SourceForm } from '../create/SourceForm'
import { prepareDraft } from '../create/prepare'
import type { CreateProgress, DraftLesson } from '../create/types'
import { EditAudio } from './EditAudio'

interface Props {
  lesson: Lesson
  store: Store
  getConfig: () => Config
  getApiKey: () => string
  onPrepared: (draft: DraftLesson) => void
  onEditContent: () => void
  onCancel: () => void
}

/** The saved script, reconstructed from the confirmed sentences. */
function scriptText(lesson: Lesson): string {
  return lesson.sentences.map((sentence) => sentence.en).join('\n')
}

async function storedFile(lesson: Lesson, store: Store): Promise<File> {
  if (lesson.audio === undefined) throw new Error('没有可用的音频')
  const extension = extensionOfPath(lesson.audio)
  const buffer = await store.readMedia(lesson.audio)
  return new File([buffer], `${lesson.id}.${extension}`, { type: mimeForExtension(extension) })
}

/**
 * Edit the inputs of a saved lesson and re-run the pipeline. Removing the
 * recording keeps the script (and re-synthesizes), removing the script keeps
 * the recording (and re-transcribes); at least one source must remain.
 */
export function EditLesson({
  lesson,
  store,
  getConfig,
  getApiKey,
  onPrepared,
  onEditContent,
  onCancel,
}: Props) {
  const [title, setTitle] = useState(lesson.title)
  const [text, setText] = useState(lesson.source === 'audio' ? '' : scriptText(lesson))
  const [replacement, setReplacement] = useState<File | null>(null)
  const [removed, setRemoved] = useState(false)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [progress, setProgress] = useState<CreateProgress>({
    stage: 'decode',
    message: '准备中…',
  })
  const abortRef = useRef<AbortController | null>(null)
  const runRef = useRef(0)

  // Synthesized audio is an output of the script, not an input to align to.
  const storedAudio = lesson.source !== 'text' && lesson.audio !== undefined
  const useStored = storedAudio && !removed
  const hasAudio = replacement !== null || useStored
  const hasText = text.trim() !== ''
  const canSubmit = !busy && (hasAudio || hasText)
  const submitLabel = hasAudio && hasText
    ? '重新对齐并确认'
    : hasAudio
      ? '重新识别并确认'
      : hasText
        ? '重新合成并确认'
        : '请保留音频或文稿'

  const submit = async (): Promise<void> => {
    if (busyRef.current || !canSubmit) return
    const apiKey = getApiKey().trim()
    if (apiKey === '') {
      setError('先在 Obsidian 设置 → English Learning 里填 API key：重新生成需要模型和语音模型')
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
    setProgress({ stage: hasAudio ? 'decode' : 'plan', message: '准备中…' })
    const config = { ...getConfig() }
    try {
      let file = replacement
      if (file === null && useStored) {
        setProgress({ stage: 'decode', message: '正在读取当前音频…' })
        file = await storedFile(lesson, store)
      }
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
          <h1 className="el-title">{busy ? '正在重新生成' : '编辑课程'}</h1>
          <p className="el-subtitle">
            {busy
              ? '请稍候，完成后会进入逐句确认。'
              : '替换或移除音频、修改文稿后重新生成；只改句子用「逐句编辑」。'}
          </p>
        </div>
        {!busy && (
          <div className="el-actions">
            <button className="el-btn el-btn--ghost" onClick={onEditContent}>
              逐句编辑
            </button>
            <button className="el-btn el-btn--ghost" onClick={onCancel}>
              ← 课程内容
            </button>
          </div>
        )}
      </header>

      <p className="el-hint" role="status">
        {notice}
      </p>

      {busy ? (
        <ProcessingView progress={progress} onCancel={cancel} />
      ) : (
        <SourceForm
          title={title}
          text={text}
          textHint={
            lesson.source === 'audio'
              ? '本课从音频识别而来，文稿留空；填上文稿后会以文稿为准重新对齐。'
              : '文稿已按当前句子拼接；修改后点下面的按钮重新生成。'
          }
          error={error}
          busy={busy}
          submitLabel={submitLabel}
          canSubmit={canSubmit}
          onTitleChange={setTitle}
          onTextChange={setText}
          onSubmit={() => {
            void submit()
          }}
          onCancel={onCancel}
        >
          <EditAudio
            lesson={lesson}
            stored={storedAudio}
            removed={removed}
            replacement={replacement}
            busy={busy}
            onRemove={() => setRemoved(true)}
            onRestore={() => setRemoved(false)}
            onReplace={setReplacement}
          />
        </SourceForm>
      )}
    </div>
  )
}
