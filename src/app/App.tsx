import * as React from 'react'
import { useCallback, useEffect, useState } from 'react'
import type { Config, Lesson } from '../types'
import type { Store } from '../core/store'
import { Library } from './Library'
import { Practice } from './Practice'

interface Props {
  store: Store
  getConfig: () => Config
  getApiKey: () => string
}

type Page = { name: 'library' } | { name: 'practice'; lesson: Lesson }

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
      {page.name === 'library' ? (
        <Library
          lessons={lessons}
          loading={loading}
          getConfig={getConfig}
          getApiKey={getApiKey}
          onOpen={(lesson) => setPage({ name: 'practice', lesson })}
          onCreated={async (lesson) => {
            await store.saveLesson(lesson)
            await refresh()
            setPage({ name: 'practice', lesson })
          }}
          onDelete={async (lesson) => {
            await store.deleteLesson(lesson.id)
            await refresh()
          }}
        />
      ) : (
        <Practice
          store={store}
          lesson={page.lesson}
          onBack={() => {
            void refresh()
            setPage({ name: 'library' })
          }}
        />
      )}
    </div>
  )
}
