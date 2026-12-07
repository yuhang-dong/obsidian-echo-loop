export function timecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00'
  const total = Math.floor(seconds)
  const mm = String(Math.floor(total / 60)).padStart(2, '0')
  const ss = String(total % 60).padStart(2, '0')
  return `${mm}:${ss}`
}

/** Two decimal places, used in editable timestamp fields. */
export function seconds(value: number): string {
  return Number.isFinite(value) ? value.toFixed(2) : '0.00'
}
