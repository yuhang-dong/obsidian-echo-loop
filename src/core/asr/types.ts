/** One word with timestamps in seconds, relative to the audio start. */
export interface AsrWord {
  text: string
  start: number
  end: number
}

/** One sentence-sized unit produced by Whisper grouping. */
export interface AsrSegment {
  id: string
  index: number
  text: string
  start: number
  end: number
  words?: AsrWord[]
}
