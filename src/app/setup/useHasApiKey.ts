import { useSyncExternalStore } from 'react'

/**
 * The API key lives outside React (Obsidian SecretStorage), so the setup
 * notice subscribes to the plugin instead of reading it once on mount.
 */
export function useHasApiKey(
  getApiKey: () => string,
  subscribe: (listener: () => void) => () => void,
): boolean {
  return useSyncExternalStore(subscribe, () => getApiKey().trim() !== '')
}
