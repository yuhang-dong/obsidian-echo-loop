import * as React from 'react'
import type { Lesson } from '../../types'
import { timecode } from '../../core/format'
import { AudioFileField } from '../create/AudioFileField'

interface Props {
  lesson: Lesson
  /** The lesson's audio is a stored recording that can be used as input. */
  stored: boolean
  removed: boolean
  replacement: File | null
  busy: boolean
  onRemove: () => void
  onRestore: () => void
  onReplace: (file: File | null) => void
}

/**
 * Audio slot of the edit form. A synthesized track is an output and is only
 * described; a stored recording can be removed (with undo) or replaced.
 */
export function EditAudio({
  lesson,
  stored,
  removed,
  replacement,
  busy,
  onRemove,
  onRestore,
  onReplace,
}: Props) {
  const label = stored
    ? '替换音频（可选）'
    : lesson.source === 'text'
      ? '替换为录音（可选）'
      : '音频 MP3（可选）'

  return (
    <AudioFileField
      file={replacement}
      busy={busy}
      label={label}
      current={
        <>
          {stored && !removed && (
            <div className="el-file">
              <span className="el-file__name">当前音频</span>
              <span className="el-file__meta">
                {lesson.duration > 0 ? timecode(lesson.duration) : '时长未知'}
              </span>
              <button
                type="button"
                className="el-btn el-btn--ghost"
                disabled={busy}
                onClick={onRemove}
              >
                移除
              </button>
            </div>
          )}

          {stored && removed && (
            <>
              <div className="el-file">
                <span className="el-file__name">已移除当前音频</span>
                <button
                  type="button"
                  className="el-btn el-btn--ghost"
                  disabled={busy}
                  onClick={onRestore}
                >
                  撤销
                </button>
              </div>
              <p className="el-hint">保存重新生成的课程后，原音频才会被替换。</p>
            </>
          )}

          {!stored && (
            <p className="el-hint">
              {lesson.audio !== undefined
                ? '当前音频由文稿合成；修改文稿或上传录音都会重新生成。'
                : '本课没有音频。'}
            </p>
          )}
        </>
      }
      onChange={onReplace}
    />
  )
}
