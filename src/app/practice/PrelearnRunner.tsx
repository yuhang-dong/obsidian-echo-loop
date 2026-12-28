import * as React from 'react'
import { useState } from 'react'
import { PrelearnArticle } from './PrelearnArticle'
import { PracticeLayout } from './PracticeLayout'
import { PracticeSetupCard } from './PracticeSetupCard'
import type { WordSelection } from './PrelearnSentence'
import type { PracticeRunnerProps } from './types'
import { usePrelearnLookup } from './usePrelearnLookup'


/** 预学: tap a word or long-press to build a phrase, then read its meaning. */
export function PrelearnRunner({
  lesson,
  getConfig,
  getApiKey,
  hasApiKey,
  openSettings,
  practice,
  onBack,
}: PracticeRunnerProps) {
  const [selection, setSelection] = useState<WordSelection | null>(null)
  const lookup = usePrelearnLookup(getConfig, getApiKey)

  const selectWord = (
    sentenceIndex: number,
    wordIndex: number,
    word: string,
    extend: boolean,
  ): void => {
    if (
      selection !== null &&
      selection.sentenceIndex === sentenceIndex &&
      selection.phrase
    ) {
      setSelection({ ...selection, end: wordIndex })
      return
    }
    if (extend && selection !== null && selection.sentenceIndex === sentenceIndex) {
      setSelection({ sentenceIndex, anchor: selection.anchor, end: wordIndex, phrase: true })
      lookup.clear()
      return
    }
    setSelection({ sentenceIndex, anchor: wordIndex, end: wordIndex, phrase: false })
    lookup.lookup(sentenceIndex, word, lesson.sentences[sentenceIndex]?.en ?? '')
  }

  const longPressWord = (sentenceIndex: number, wordIndex: number): void => {
    setSelection({ sentenceIndex, anchor: wordIndex, end: wordIndex, phrase: true })
    lookup.clear()
  }

  const queryPhrase = (sentenceIndex: number, phrase: string, sentence: string): void => {
    if (phrase === '') return
    setSelection((previous) =>
      previous === null ? null : { ...previous, phrase: false },
    )
    lookup.lookup(sentenceIndex, phrase, sentence)
  }

  if (!hasApiKey) {
    return (
      <PracticeLayout practice={practice} onBack={onBack}>
        <PracticeSetupCard
          title="预学需要模型释义"
          text="点词或长按选词组后，要由模型结合句子给出中文意思。先在设置里填一个 API key。"
          onOpenSettings={openSettings}
        />
      </PracticeLayout>
    )
  }

  return (
    <PracticeLayout practice={practice} onBack={onBack}>
      <div className="el-prelearn">
        <p className="el-prelearn__hint">点词查意思；长按一个词（或按住 Shift）再点另一个词，查整段词组。</p>
        <PrelearnArticle
          sentences={lesson.sentences}
          selection={selection}
          lookupState={lookup.state}
          onSelectWord={selectWord}
          onLongPressWord={longPressWord}
          onQueryPhrase={queryPhrase}
          onCancelPhrase={() => {
            setSelection(null)
            lookup.clear()
          }}
          onRetryLookup={lookup.retry}
        />
      </div>
    </PracticeLayout>
  )
}
