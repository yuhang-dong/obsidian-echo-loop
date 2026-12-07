import * as React from 'react'
import { useId } from 'react'

interface Props {
  /** The library explains the prerequisite; the create form warns before submit. */
  variant: 'library' | 'create'
  hasLessons: boolean
  onOpenSettings: () => void
}

/**
 * A setup prerequisite is not an error and not a wizard: it names the one
 * missing thing, says what still works, and offers the settings shortcut.
 */
export function SetupNotice({ variant, hasLessons, onOpenSettings }: Props) {
  const titleId = useId()
  const copy =
    variant === 'create'
      ? {
          title: '还没有 API key',
          text: '准备课程需要 API key 做切句和翻译；先在设置里填一个再回来。',
        }
      : hasLessons
        ? {
            title: '这台设备还没有 API key',
            text: '已有课程可以正常播放和听写；新建或重新生成课程需要 API key。密钥不随 vault 同步，每台设备填一次。',
          }
        : {
            title: '先连接一个模型',
            text: '新建课程需要 API key 做切句和翻译。Whisper 和 Kokoro 模型会在首次使用时自动下载（约\u00a0170MB），只存本机。',
          }

  return (
    <section className="el-setup" aria-labelledby={titleId}>
      <div className="el-setup__body">
        <h2 className="el-setup__title" id={titleId}>
          {copy.title}
        </h2>
        <p className="el-setup__text">{copy.text}</p>
      </div>
      <button type="button" className="el-btn el-btn--primary" onClick={onOpenSettings}>
        打开设置
      </button>
    </section>
  )
}
