import * as React from 'react'
import type { Sentence } from '../../types'
import { PrelearnSentence } from './PrelearnSentence'
import type { WordSelection } from './PrelearnSentence'
import type { PrelearnLookupState } from './usePrelearnLookup'

interface Props {
  sentences: readonly Sentence[]
  selection: WordSelection | null
  lookupState: PrelearnLookupState
  onSelectWord: (sentenceIndex: number, wordIndex: number, word: string, extend: boolean) => void
  onLongPressWord: (sentenceIndex: number, wordIndex: number) => void
  onQueryPhrase: (sentenceIndex: number, phrase: string, sentence: string) => void
  onCancelPhrase: () => void
  onRetryLookup: () => void
}

export function PrelearnArticle({
  sentences,
  selection,
  lookupState,
  onSelectWord,
  onLongPressWord,
  onQueryPhrase,
  onCancelPhrase,
  onRetryLookup,
}: Props) {
  return (
    <ol className="el-prelearn__list">
      {sentences.map((sentence, index) => (
        <PrelearnSentence
          key={index}
          index={index}
          sentence={sentence}
          selection={selection}
          lookupState={lookupState}
          onSelectWord={onSelectWord}
          onLongPressWord={onLongPressWord}
          onQueryPhrase={onQueryPhrase}
          onCancelPhrase={onCancelPhrase}
          onRetryLookup={onRetryLookup}
        />
      ))}
    </ol>
  )
}
