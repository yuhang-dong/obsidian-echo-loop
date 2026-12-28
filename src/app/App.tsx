import * as React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Config, Lesson, PracticeKind, PracticeRun } from '../types'
import type { Store } from '../platform/store'
import { Library } from './Library'
import { PracticePage } from './practice/PracticePage'
import { CreateLesson } from './create/CreateLesson'
import type { DraftLesson } from './create/types'
import { EditDraft } from './edit/EditDraft'
import { EditLesson } from './edit/EditLesson'
import { LessonDetail } from './lesson/LessonDetail'
import { ReviewLesson } from './review/ReviewLesson'
import { useHasApiKey } from './setup/useHasApiKey'
import { useMobileInsets } from './useMobileInsets'
import { AiHost } from './ai/AiHost'
import type { AiHostHandle } from './ai/AiHost'
import { AskEiProvider } from './ai/AskEiContext'
import type { AskEiApi } from './ai/AskEiContext'
import type { AskFeedbackContext } from '../core/practice/askContext'
import { WrongBoard } from './wrongbook/WrongBoard'
import { WrongLearnPage } from './wrongbook/WrongLearnPage'
import { useWrongCards } from './wrongbook/useWrongCards'

interface Props {
  store: Store
  getConfig: () => Config
  getApiKey: () => string
  subscribeApiKey: (listener: () => void) => () => void
  openSettings: () => void
}

type Page =
  | { name: 'library' }
  | { name: 'lesson'; lesson: Lesson; saved?: 'created' | 'updated' }
  | { name: 'create' }
  | { name: 'edit'; lesson: Lesson }
  | { name: 'editDraft'; lesson: Lesson }
  | { name: 'review'; draft: DraftLesson; existing?: Lesson }
  | { name: 'practice'; lesson: Lesson; kind: PracticeKind; resume?: PracticeRun }
  | { name: 'wrongbook' }
  | { name: 'wrongLearn'; mode: 'learn' | 'test' }

export function App({ store, getConfig, getApiKey, subscribeApiKey, openSettings }: Props) {
  const [page, setPage] = useState<Page>({ name: 'library' })
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const hasApiKey = useHasApiKey(getApiKey, subscribeApiKey)
  const wrongCards = useWrongCards(store)
  const aiRef = useRef<AiHostHandle | null>(null)
  const askAbout = useCallback((context: AskFeedbackContext) => {
    aiRef.current?.askAbout(context)
  }, [])
  const resetAsk = useCallback(() => {
    aiRef.current?.reset()
  }, [])
  const askApi: AskEiApi = { askAbout, reset: resetAsk }
  // 小EI only proposes; this is the one write path, and it runs on the click.
  const addKnowledgeCard = useCallback(
    async (content: string): Promise<void> => {
      const added = await wrongCards.add(content)
      if (!added) throw new Error('没有写进错题本，再试一次。')
    },
    [wrongCards.add],
  )

  // The thread belongs to the sentence on screen; leaving the practice page
  // must not leave a stale quote or an answer about another exercise.
  useEffect(() => {
    if (page.name === 'practice') return
    aiRef.current?.reset()
  }, [page.name])
  // Publishes --el-safe-bottom / --el-keyboard-height for the whole app,
  // including the body-portaled 小EI panel.
  useMobileInsets()

  const refresh = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      setLessons(await store.listLessons())
    } catch (failure) {
      setLoadError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      setLoading(false)
    }
  }, [store])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return (
    <div className="el-app" data-ignore-swipe="true">
      {page.name === 'library' && (
        <Library
          lessons={lessons}
          loading={loading}
          error={loadError}
          hasApiKey={hasApiKey}
          onOpenSettings={openSettings}
          onRetry={() => {
            void refresh()
          }}
          wrongCount={wrongCards.cards.filter((card) => !card.mastered).length}
          onOpen={(lesson) => setPage({ name: 'lesson', lesson })}
          onCreate={() => setPage({ name: 'create' })}
          onOpenWrongBook={() => {
            wrongCards.refresh()
            setPage({ name: 'wrongbook' })
          }}
          onDelete={async (lesson) => {
            await store.deleteLesson(lesson)
            await refresh()
          }}
        />
      )}

      {page.name === 'lesson' && (
        <LessonDetail
          store={store}
          lesson={page.lesson}
          saved={page.saved}
          onBack={() => {
            // A card may have been added from a practice; refresh the count.
            wrongCards.refresh()
            setPage({ name: 'library' })
          }}
          onEdit={() => setPage({ name: 'edit', lesson: page.lesson })}
          onStart={(kind, resume) =>
            setPage({
              name: 'practice',
              lesson: page.lesson,
              kind,
              ...(resume === null ? {} : { resume }),
            })
          }
        />
      )}

      {page.name === 'edit' && (
        <EditLesson
          lesson={page.lesson}
          store={store}
          getConfig={getConfig}
          getApiKey={getApiKey}
          onPrepared={(draft) => setPage({ name: 'review', draft, existing: page.lesson })}
          onEditContent={() => setPage({ name: 'editDraft', lesson: page.lesson })}
          onCancel={() => setPage({ name: 'lesson', lesson: page.lesson })}
        />
      )}

      {page.name === 'editDraft' && (
        <EditDraft
          store={store}
          lesson={page.lesson}
          onReady={(draft) => setPage({ name: 'review', draft, existing: page.lesson })}
          onCancel={() => setPage({ name: 'lesson', lesson: page.lesson })}
        />
      )}

      {page.name === 'create' && (
        <CreateLesson
          getConfig={getConfig}
          getApiKey={getApiKey}
          hasApiKey={hasApiKey}
          onOpenSettings={openSettings}
          onPrepared={(draft) => setPage({ name: 'review', draft })}
          onCancel={() => setPage({ name: 'library' })}
        />
      )}

      {page.name === 'review' && (
        <ReviewLesson
          draft={page.draft}
          store={store}
          existing={page.existing}
          onCancel={() =>
            setPage(
              page.existing === undefined
                ? { name: 'library' }
                : { name: 'lesson', lesson: page.existing },
            )
          }
          onSaved={async (lesson) => {
            // The lesson is already written; a failed list refresh must not
            // bounce the user back to the review page.
            await refresh().catch(() => undefined)
            setPage({
              name: 'lesson',
              lesson,
              saved: page.existing === undefined ? 'created' : 'updated',
            })
          }}
        />
      )}

      {page.name === 'wrongbook' && (
        <WrongBoard
          cards={wrongCards.cards}
          loading={wrongCards.loading}
          error={wrongCards.error}
          onAdd={wrongCards.add}
          onRemove={wrongCards.remove}
          onRestore={wrongCards.restore}
          onSetMastered={wrongCards.setMastered}
          onLearn={() => setPage({ name: 'wrongLearn', mode: 'learn' })}
          onTest={() => setPage({ name: 'wrongLearn', mode: 'test' })}
          onBack={() => setPage({ name: 'library' })}
        />
      )}

      {page.name === 'wrongLearn' && (
        <WrongLearnPage
          mode={page.mode}
          cards={wrongCards.cards}
          error={wrongCards.error}
          getConfig={getConfig}
          getApiKey={getApiKey}
          hasApiKey={hasApiKey}
          openSettings={openSettings}
          onTrain={wrongCards.incrementTrained}
          onMaster={(id) => wrongCards.setMastered(id, true)}
          onAddCard={wrongCards.add}
          onExit={() => setPage({ name: 'wrongbook' })}
        />
      )}

      {page.name === 'practice' && (
        <AskEiProvider value={askApi}>
          <PracticePage
            store={store}
            getConfig={getConfig}
            getApiKey={getApiKey}
            hasApiKey={hasApiKey}
            openSettings={openSettings}
            lesson={page.lesson}
            kind={page.kind}
            resume={page.resume}
            onBack={() => {
              void refresh().catch(() => undefined)
              setPage({ name: 'lesson', lesson: page.lesson })
            }}
          />
        </AskEiProvider>
      )}

      <AiHost
        ref={aiRef}
        getConfig={getConfig}
        onAddKnowledgeCard={addKnowledgeCard}
        getApiKey={getApiKey}
        subscribeApiKey={subscribeApiKey}
        openSettings={openSettings}
        raised={page.name === 'practice'}
      />
    </div>
  )
}
