import { useEffect, useState } from 'react'

/** Object URL tied to the component lifetime of the given blob. */
export function useObjectUrl(blob: Blob): string {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => {
      URL.revokeObjectURL(next)
    }
  }, [blob])
  return url
}
