/** Cache Storage is shared by the page and the workers on the same origin. */
export async function isModelCached(model: string): Promise<boolean> {
  if (typeof caches === 'undefined') return false
  for (const name of await caches.keys()) {
    const cache = await caches.open(name)
    for (const request of await cache.keys()) {
      if (request.url.includes(model)) return true
    }
  }
  return false
}

export async function removeModelCache(model: string): Promise<number> {
  if (typeof caches === 'undefined') return 0
  let removed = 0
  for (const name of await caches.keys()) {
    const cache = await caches.open(name)
    for (const request of await cache.keys()) {
      if (request.url.includes(model)) {
        await cache.delete(request)
        removed += 1
      }
    }
  }
  return removed
}
