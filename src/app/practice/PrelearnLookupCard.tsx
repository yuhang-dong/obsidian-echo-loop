import * as React from 'react'
import type { PrelearnLookupState } from './usePrelearnLookup'

interface Props {
  state: Exclude<PrelearnLookupState, { phase: 'idle' }>
  onRetry: () => void
}

/** The inline meaning card under the sentence where the word was selected. */
export function PrelearnLookupCard({ state, onRetry }: Props) {
  if (state.phase === 'loading') {
    return (
      <div className="el-prelearn__lookup is-loading" role="status" aria-busy="true">
        <p className="el-prelearn__lookup-loading">正在查「{state.term}」…</p>
      </div>
    )
  }

  if (state.phase === 'error') {
    return (
      <div className="el-prelearn__lookup is-error" role="alert">
        <p className="el-prelearn__lookup-error">这次没查出来：{state.error}</p>
        <button type="button" className="el-btn el-btn--ghost" onClick={onRetry}>
          重试
        </button>
      </div>
    )
  }

  const { lookup } = state
  return (
    <aside className="el-prelearn__lookup" aria-live="polite">
      <div className="el-prelearn__lookup-head">
        <strong className="el-prelearn__term">{lookup.term}</strong>
        {lookup.pronunciation !== '' && (
          <span className="el-prelearn__phonetic">{lookup.pronunciation}</span>
        )}
        {lookup.partOfSpeech !== '' && (
          <span className="el-chip el-prelearn__pos">{lookup.partOfSpeech}</span>
        )}
      </div>
      <p className="el-prelearn__meaning">{lookup.meaning}</p>
      {lookup.usage !== '' && <p className="el-prelearn__usage">用法：{lookup.usage}</p>}
      {lookup.example !== '' && (
        <p className="el-prelearn__example">
          {lookup.example}
          {lookup.exampleZh !== '' && (
            <span className="el-prelearn__example-zh"> · {lookup.exampleZh}</span>
          )}
        </p>
      )}
    </aside>
  )
}
