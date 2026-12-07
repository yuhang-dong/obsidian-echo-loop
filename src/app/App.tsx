import * as React from 'react'
import { useCallback, useEffect, useState } from 'react'
import type { Config, Lesson } from '../types'
import type { Store } from '../platform/store'
import { Library } from './Library'
import { Practice } from './Practice'
import { CreateLesson } from './create/CreateLesson'
import type { DraftLesson } from './create/types'
import { LessonDetail } from './lesson/LessonDetail'
import { ReviewLesson } from './review/ReviewLesson'

interface Props {
  store: Store
  getConfig: () => Config
  getApiKey: () => string
}

type Page =
  | { name: 'library' }
  | { name: 'lesson'; lesson: Lesson; justSaved?: boolean }
  | { name: 'create' }
  | { name: 'review'; draft: DraftLesson }
  | { name: 'practice'; lesson: Lesson }

export function App({ store, getConfig, getApiKey }: Props) {
  const [page, setPage] = useState<Page>({ name: 'library' })
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      setLessons(await store.listLessons())
    } finally {
      setLoading(false)
    }
  }, [store])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return (
    <div className="el-app">
      {page.name === 'library' && (
        <Library
          lessons={lessons}
          loading={loading}
          onOpen={(lesson) => setPage({ name: 'lesson', lesson })}
          onCreate={() => setPage({ name: 'create' })}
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
          justSaved={page.justSaved}
          onBack={() => setPage({ name: 'library' })}
          onStart={() => setPage({ name: 'practice', lesson: page.lesson })}
        />
      )}

      {page.name === 'create' && (
        <CreateLesson
          getConfig={getConfig}
          getApiKey={getApiKey}
          onPrepared={(draft) => setPage({ name: 'review', draft })}
          onCancel={() => setPage({ name: 'library' })}
        />
      )}

      {page.name === 'review' && (
        <ReviewLesson
          draft={page.draft}
          store={store}
          onCancel={() => setPage({ name: 'library' })}
          onSaved={async (lesson) => {
            // The lesson is already written; a failed list refresh must not
            // bounce the user back to the review page.
            await refresh().catch(() => undefined)
            setPage({ name: 'lesson', lesson, justSaved: true })
          }}
        />
      )}

      {page.name === 'practice' && (
        <Practice
          store={store}
          lesson={page.lesson}
          onBack={() => {
            void refresh().catch(() => undefined)
            setPage({ name: 'lesson', lesson: page.lesson })
          }}
        />
      )}
    </div>
  )
}
