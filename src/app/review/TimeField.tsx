import * as React from 'react'
import { useEffect, useState } from 'react'
import { seconds } from '../../core/format'

interface Props {
  label: string
  value: number
  max: number
  disabled?: boolean
  onCommit: (value: number) => void
}

/**
 * Text input rather than `type=number`: typing "1." or clearing the field
 * should not fight a controlled numeric value. The value is committed on blur
 * or Enter, and invalid input reverts.
 */
export function TimeField({ label, value, max, disabled = false, onCommit }: Props) {
  const [draft, setDraft] = useState(seconds(value))
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) setDraft(seconds(value))
  }, [value, focused])

  const parse = (raw: string): number | null => {
    if (raw.trim() === '') return null
    const parsed = Number(raw.replace(',', '.'))
    if (!Number.isFinite(parsed)) return null
    const upper = max > 0 ? max : parsed
    return Math.max(0, Math.min(upper, parsed))
  }

  const commit = (): void => {
    const clamped = parse(draft)
    if (clamped === null) {
      setDraft(seconds(value))
      return
    }
    setDraft(seconds(clamped))
    onCommit(clamped)
  }

  return (
    <label className="el-time">
      <span className="el-time__label">{label}</span>
      <input
        className="el-input el-time__input"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={draft}
        disabled={disabled}
        aria-label={`${label}（秒）`}
        onChange={(event) => {
          const raw = event.target.value
          setDraft(raw)
          // Commit valid keystrokes so Save sees the latest timestamp even if
          // the field never blurs; the displayed draft stays as typed.
          const clamped = parse(raw)
          if (clamped !== null) onCommit(clamped)
        }}
        onBlur={() => {
          setFocused(false)
          commit()
        }}
        onFocus={(event) => {
          setFocused(true)
          event.currentTarget.select()
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            event.currentTarget.blur()
          }
        }}
      />
      <span className="el-time__unit">秒</span>
    </label>
  )
}
