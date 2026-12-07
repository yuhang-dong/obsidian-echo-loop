export const ICON_ID = 'english-learning'

/**
 * Custom mark: a speech bubble with three sound bars. The bubble is spoken
 * English, the bars are the audio the learner works from; together they read
 * as language practice rather than a generic book or recorder.
 *
 * Obsidian takes the SVG body only and wraps it in a 0 0 100 100 view box.
 * 8.33 is Lucide's 2/24 stroke at that scale; currentColor keeps Obsidian's
 * icon colors and themes.
 */
export const ICON_SVG = `<g fill="none" stroke="currentColor" stroke-width="8.33" stroke-linecap="round" stroke-linejoin="round">
  <path d="M50 14c-21 0-38 13-38 29 0 11 7 20 18 25l-4 15 16-9c2 .3 5 .5 8 .5 21 0 38-13 38-29S71 14 50 14z"/>
  <path d="M36 42v12"/>
  <path d="M50 34v28"/>
  <path d="M64 40v16"/>
</g>`
