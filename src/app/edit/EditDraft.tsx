import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { Lesson } from '../../types'
import type { Store } from '../../platform/store'
import type { DraftLesson } from '../create/types'
import { extensionOfPath, mimeForExtension } from '../../core/audio/extension'
import { decodeAudioFile } from '../../platform/audio/decode'
import { computeWaveform } from '../../core/audio/waveform'

interface Props {
  store: Store
  lesson: Lesson
  onReady: (draft: DraftLesson) => void
  onCancel: () => void
}

/**
 * Sentence editing needs the stored recording decoded for the waveform editor.
 * This loader keeps ReviewLesson free of vault IO and explains the wait.
 */
export function EditDraft({ store, lesson, onReady, onCancel }: Props) {
  const [error, setError] = useState('')
  const readyRef = useRef(onReady)

  useEffect(() => {
    readyRef.current = onReady
  }, [onReady])

  useEffect(() => {
    let cancelled = false

    void (async () => {
      try {
        if (lesson.audio === undefined) {
          throw new Error('本课没有音频，无法编辑时间戳。请先在「编辑课程」里生成音频。')
        }
        const extension = extensionOfPath(lesson.audio)
        const buffer = await store.readMedia(lesson.audio)
        if (cancelled) return
        const blob = new Blob([buffer], { type: mimeForExtension(extension) })
        const decoded = await decodeAudioFile(blob)
        if (cancelled) return
        readyRef.current({
          title: lesson.title,
          source: lesson.source,
          duration: decoded.duration,
          sentences: lesson.sentences,
          speakers: lesson.speakers ?? [],
          audio: blob,
          audioExt: extension,
          generated: lesson.source === 'text',
          waveform: computeWaveform(decoded.pcm, decoded.duration),
          audioUnchanged: true,
        })
      } catch (failure) {
        if (!cancelled) {
          setError(failure instanceof Error ? failure.message : String(failure))
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [lesson, store])

  return (
    <div className="el-page">
      <header className="el-topbar">
        <div>
          <h1 className="el-title">编辑课程</h1>
          <p className="el-subtitle">
            {error === '' ? '正在读取音频并绘制波形…' : '无法打开逐句编辑'}
          </p>
        </div>
        <div className="el-actions">
          <button className="el-btn el-btn--ghost" onClick={onCancel}>
            ← 课程内容
          </button>
        </div>
      </header>

      {error === '' ? (
        <section className="el-card el-process" aria-live="polite">
          <p className="el-process__stage">读取音频</p>
          <p className="el-process__message">正在解码音频，长音频需要几秒钟。</p>
        </section>
      ) : (
        <p className="el-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
