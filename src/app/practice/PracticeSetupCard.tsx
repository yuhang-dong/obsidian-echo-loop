import * as React from 'react'

interface Props {
  title: string
  text: string
  onOpenSettings: () => void
}

/** A model-backed mode names its missing prerequisite before it can start. */
export function PracticeSetupCard({ title, text, onOpenSettings }: Props) {
  return (
    <section className="el-setup" aria-label={title}>
      <div className="el-setup__body">
        <h2 className="el-setup__title">{title}</h2>
        <p className="el-setup__text">{text}</p>
      </div>
      <button type="button" className="el-btn el-btn--primary" onClick={onOpenSettings}>
        去设置
      </button>
    </section>
  )
}
