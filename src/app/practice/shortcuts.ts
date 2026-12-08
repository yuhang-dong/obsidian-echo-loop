/**
 * Commands are registered once by the plugin while a dictation runner comes and
 * goes with its view. The runner publishes its current actions here; outside a
 * practice the command explains that instead of silently doing nothing.
 *
 * This is what makes "Replay sentence" reachable from Obsidian's mobile
 * toolbar: Obsidian has no API to place a plugin button there, but it can pin
 * any registered command (Settings → Mobile → Manage toolbar options).
 */
export type PracticeShortcut = 'replay' | 'previous' | 'next'

type Handlers = Partial<Record<PracticeShortcut, () => void>>

let handlers: Handlers = {}

export function registerPracticeShortcuts(next: Handlers): () => void {
  handlers = next
  return () => {
    if (handlers === next) handlers = {}
  }
}

export function runPracticeShortcut(action: PracticeShortcut): boolean {
  const handler = handlers[action]
  if (handler === undefined) return false
  handler()
  return true
}
