import * as React from 'react'
import type { DraftLesson } from '../create/types'

interface Props {
  draft: DraftLesson
  title: string
  saving: boolean
  onTitleChange: (value: string) => void
}

/** Editable title plus the source-specific notes above the sentence list. */
export function ReviewIntro({ draft, title, saving, onTitleChange }: Props) {
  return (
    <>
      <label className="el-field el-review__title">
        <span className="el-field__label">课程标题</span>
        <input
          className="el-input"
          value={title}
          disabled={saving}
          onChange={(event) => onTitleChange(event.target.value)}
        />
      </label>

      {draft.speakers.length > 0 && (
        <p className="el-meta">
          说话人：
          {draft.speakers.map((speaker) => `${speaker.name}（${speaker.voice}）`).join(' · ')}
        </p>
      )}

      {draft.source !== 'text' && (
        <p className="el-hint">时间戳已在 Whisper 边界 ±1 秒内按波形尝试微调。</p>
      )}

      <p className="el-hint">
        每句下方是它的时间轴：拖动两端把手微调，点击波形移动最近端点，方向键也可调整。
      </p>

      {draft.generated && (
        <p className="el-hint">
          Kokoro 合成课：修改英文会更新字幕和练习文本，但不会重新合成语音。
        </p>
      )}
    </>
  )
}
