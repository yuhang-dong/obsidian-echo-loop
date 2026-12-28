import * as React from 'react'
import { selectedPhrase, tokenizeSentence } from '../../core/practice/prelearn'
import type { Sentence } from '../../types'
import { PrelearnLookupCard } from './PrelearnLookupCard'
import { PrelearnWord } from './PrelearnWord'
import type { PrelearnLookupState } from './usePrelearnLookup'

export interface WordSelection {
  sentenceIndex: number
  /** The word the phrase started from. */
  anchor: number
  end: number
  /** True while the learner is still extending the range. */
  phrase: boolean
}

interface Props {
  index: number
  sentence: Sentence
  selection: WordSelection | null
  lookupState: PrelearnLookupState
  onSelectWord: (sentenceIndex: number, wordIndex: number, word: string, extend: boolean) => void
  onLongPressWord: (sentenceIndex: number, wordIndex: number) => void
  onQueryPhrase: (sentenceIndex: number, phrase: string, sentence: string) => void
  onCancelPhrase: () => void
  onRetryLookup: () => void
}

/** One paragraph of the article with its own word range and lookup result. */
export function PrelearnSentence({
  index,
  sentence,
  selection,
  lookupState,
  onSelectWord,
  onLongPressWord,
  onQueryPhrase,
  onCancelPhrase,
  onRetryLookup,
}: Props) {
  const tokens = tokenizeSentence(sentence.en)
  const active = selection !== null && selection.sentenceIndex === index ? selection : null
  const phrase = active === null ? '' : selectedPhrase(tokens, active.anchor, active.end)
  const from = active === null ? -1 : Math.min(active.anchor, active.end)
  const to = active === null ? -1 : Math.max(active.anchor, active.end)
  const result = lookupState.phase !== 'idle' && lookupState.sentenceIndex === index ? lookupState : null

  return (
    <li className="el-prelearn__sentence">
      <p className="el-prelearn__text">
        <span className="el-prelearn__number" aria-hidden="true">
          {index + 1}
        </span>
        {tokens.map((token, tokenIndex) =>
          token.word && token.wordIndex !== null ? (
            <PrelearnWord
              key={`${tokenIndex}-${token.wordIndex}`}
              token={token}
              sentenceIndex={index}
              selected={active !== null && token.wordIndex >= from && token.wordIndex <= to}
              onSelect={onSelectWord}
              onLongPress={onLongPressWord}
            />
          ) : (
            <span key={`${tokenIndex}-space`}>{token.text}</span>
          ),
        )}
      </p>

      {active?.phrase === true && (
        <div className="el-prelearn__selection" role="group" aria-label="已选词组">
          <span className="el-prelearn__selection-text">
            已选：{phrase === '' ? '…' : phrase}
          </span>
          <span className="el-prelearn__selection-actions">
            <button
              type="button"
              className="el-btn el-btn--primary"
              disabled={phrase === ''}
              onClick={() => onQueryPhrase(index, phrase, sentence.en)}
            >
              查这个词组
            </button>
            <button type="button" className="el-btn el-btn--ghost" onClick={onCancelPhrase}>
              取消
            </button>
          </span>
        </div>
      )}

      {result !== null && <PrelearnLookupCard state={result} onRetry={onRetryLookup} />}
    </li>
  )
}
