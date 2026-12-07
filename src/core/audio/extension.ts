const MIME_EXTENSIONS: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
  'audio/opus': 'opus',
  'audio/flac': 'flac',
  'audio/webm': 'webm',
}

const KNOWN = new Set(['mp3', 'wav', 'm4a', 'aac', 'ogg', 'oga', 'opus', 'flac', 'webm'])

/** Vault media extension for an uploaded recording; falls back to mp3. */
export function audioExtension(file: Blob): string {
  const mime = file.type.toLowerCase().split(';')[0] ?? ''
  const byMime = MIME_EXTENSIONS[mime]
  if (byMime !== undefined) return byMime

  const name = (file as Blob & { name?: string }).name ?? ''
  const match = name.match(/\.([a-z0-9]+)$/i)
  const byName = match?.[1]?.toLowerCase() ?? ''
  return KNOWN.has(byName) ? byName : 'mp3'
}

const EXTENSION_MIMES: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  flac: 'audio/flac',
  webm: 'audio/webm',
}

/** MIME type for a stored media extension, used when re-reading vault audio. */
export function mimeForExtension(extension: string): string {
  return EXTENSION_MIMES[extension.toLowerCase()] ?? 'audio/mpeg'
}

/** Extension of a stored media path, without the dot. */
export function extensionOfPath(path: string): string {
  const match = path.match(/\.([a-z0-9]+)$/i)
  return match?.[1]?.toLowerCase() ?? 'mp3'
}
