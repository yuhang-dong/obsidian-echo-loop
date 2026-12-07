/**
 * Obsidian's renderer and its workers expose Node's `process`. Two different
 * detectors then think they run on Node:
 *
 * - transformers.js: `process.release.name === "node"`
 * - onnxruntime-web: `process.versions.node && process.type !== "renderer"`
 *
 * Both must be redirected or ORT tries to load Node's `worker_threads` inside
 * a browser worker. `release.name` is non-writable, so it is redefined.
 */
export function preferWebBackend(): void {
  if (typeof process === 'undefined') return

  const proc = process as unknown as { type?: string; release?: { name?: string } }
  try {
    proc.type = 'renderer'
  } catch {
    // Read-only in some builds; the fallbacks below still help.
  }

  if (proc.type !== 'renderer') {
    // ORT reads process.versions.node directly, so drop it when type is stuck.
    try {
      Object.defineProperty(process, 'versions', { value: {}, configurable: true })
    } catch {
      // Frozen; the release redefinition below is the last lever.
    }
  }

  const release = proc.release
  if (release === undefined || release.name === 'node') {
    try {
      Object.defineProperty(process, 'release', {
        value: { ...release, name: 'electron' },
        configurable: true,
      })
    } catch {
      // Frozen process object; the model load will report the real error.
    }
  }
}
