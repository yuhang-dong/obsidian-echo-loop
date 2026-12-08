import remend from 'remend'

/**
 * While tokens arrive, `**bold` or `` `code `` would render as raw syntax.
 * `remend` (the same helper Streamdown uses) closes those fragments; the final
 * answer is rendered exactly as written so we never alter completed output.
 * Incomplete links stay plain text instead of pointing at a sentinel URL.
 */
export function healStreamingMarkdown(text: string, streaming: boolean): string {
  return streaming ? remend(text, { linkMode: 'text-only' }) : text
}
