import * as React from 'react'
import { useRef } from 'react'

export type DetailTab = 'practice' | 'content'

const TABS: readonly { id: DetailTab; label: string }[] = [
  { id: 'practice', label: '练习' },
  { id: 'content', label: '内容' },
]

interface Props {
  active: DetailTab
  /** Sentence count, shown next to 内容 so a long lesson is visible up front. */
  sentences: number
  onChange: (tab: DetailTab) => void
}

export function detailTabId(tab: DetailTab): string {
  return `el-detail-tab-${tab}`
}

export function detailPanelId(tab: DetailTab): string {
  return `el-detail-panel-${tab}`
}

/**
 * Practice and content are two jobs: doing a dictation and reading the lesson.
 * They sit in one tab list so the sentence list no longer pushes the practice
 * entry below the fold. Selection follows focus, as the WAI-ARIA tabs pattern
 * and Chrome's guidance recommend for instantly rendered panels.
 */
export function DetailTabs({ active, sentences, onChange }: Props) {
  const listRef = useRef<HTMLDivElement | null>(null)

  const select = (tab: DetailTab): void => {
    onChange(tab)
    listRef.current?.querySelector<HTMLButtonElement>(`#${detailTabId(tab)}`)?.focus()
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const index = TABS.findIndex((tab) => tab.id === active)
    const last = TABS.length - 1
    let next: number
    switch (event.key) {
      case 'ArrowRight':
        next = index === last ? 0 : index + 1
        break
      case 'ArrowLeft':
        next = index === 0 ? last : index - 1
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = last
        break
      default:
        return
    }
    event.preventDefault()
    const tab = TABS[next]
    if (tab !== undefined) select(tab.id)
  }

  return (
    <div
      className="el-detail-tabs"
      role="tablist"
      aria-label="课程详情"
      ref={listRef}
      onKeyDown={onKeyDown}
    >
      {TABS.map((tab) => {
        const selected = tab.id === active
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={detailTabId(tab.id)}
            className={`el-detail-tabs__tab${selected ? ' is-active' : ''}`}
            aria-selected={selected}
            aria-controls={detailPanelId(tab.id)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
            {tab.id === 'content' && sentences > 0 && (
              <span className="el-detail-tabs__count">{sentences}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
