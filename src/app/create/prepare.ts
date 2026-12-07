import type { DraftLesson, PrepareOptions } from './types'
import { prepareFromAudio } from './prepareAudio'
import { prepareFromText } from './prepareText'
import { throwIfAborted } from './prepareShared'

/**
 * Turn a script, a recording, or both into a reviewable lesson. Nothing is
 * written to the vault here; the confirmation page owns the save.
 */
export async function prepareDraft(request: PrepareOptions): Promise<DraftLesson> {
  throwIfAborted(request.signal)
  const file = request.input.file
  if (file === null) return prepareFromText(request)
  return prepareFromAudio(request)
}
