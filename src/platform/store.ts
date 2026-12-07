import type { App } from 'obsidian'
import { normalizePath } from 'obsidian'
import type { Attempt, Config, Lesson } from '../types'
import type { StoredConfig } from '../types'
import { DEFAULT_CONFIG } from '../types'

/** Everything the app owns lives under one synced folder in the vault. */
export const ROOT = 'EnglishLearning'
const LESSONS = `${ROOT}/lessons`
const PRACTICE = `${ROOT}/practice`
const MEDIA = `${ROOT}/media`
const CONFIG = `${ROOT}/config.json`
const DEVICE_KEY = 'english-learning-device'

export class Store {
  constructor(private readonly app: App) {}

  private get adapter() {
    return this.app.vault.adapter
  }

  async ensureDirs(): Promise<void> {
    for (const dir of [ROOT, LESSONS, PRACTICE, MEDIA]) {
      if (!(await this.adapter.exists(dir))) await this.adapter.mkdir(dir)
    }
  }

  async listLessons(): Promise<Lesson[]> {
    if (!(await this.adapter.exists(LESSONS))) return []
    const { files } = await this.adapter.list(LESSONS)
    const lessons: Lesson[] = []
    for (const file of files) {
      if (!file.endsWith('.json')) continue
      try {
        lessons.push(JSON.parse(await this.adapter.read(file)) as Lesson)
      } catch {
        // A half-synced or hand-edited file should not take the library down.
      }
    }
    return lessons.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async saveLesson(lesson: Lesson): Promise<void> {
    await this.ensureDirs()
    await this.adapter.write(
      normalizePath(`${LESSONS}/${lesson.id}.json`),
      JSON.stringify(lesson, null, 2),
    )
  }

  /**
   * Write a lesson attachment and return its vault-relative path. A variant
   * keeps the old file until the caller has saved the lesson that points at the
   * new one, so a failed save never destroys the current audio.
   */
  async saveMedia(
    id: string,
    extension: string,
    data: ArrayBuffer,
    variant?: string,
  ): Promise<string> {
    await this.ensureDirs()
    const suffix = extension.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin'
    const token =
      variant === undefined ? '' : `-${variant.replace(/[^a-z0-9]/gi, '').toLowerCase()}`
    const path = normalizePath(`${MEDIA}/${id}${token}.${suffix}`)
    await this.adapter.writeBinary(path, data)
    return path
  }

  /** Read a stored recording back for editing or re-alignment. */
  async readMedia(path: string): Promise<ArrayBuffer> {
    if (!path.startsWith(`${MEDIA}/`)) throw new Error('不是课程音频')
    if (!(await this.adapter.exists(path))) throw new Error('课程音频文件不存在')
    return this.adapter.readBinary(path)
  }

  async deleteMedia(path: string): Promise<void> {
    if (!path.startsWith(`${MEDIA}/`)) return
    if (await this.adapter.exists(path)) await this.adapter.remove(path)
  }

  async deleteLesson(lesson: Lesson): Promise<void> {
    const paths = [
      `${LESSONS}/${lesson.id}.json`,
      `${PRACTICE}/${lesson.id}.jsonl`,
    ]
    if (lesson.audio !== undefined && lesson.audio.startsWith(`${MEDIA}/`)) {
      paths.push(lesson.audio)
    }
    for (const path of paths) {
      if (await this.adapter.exists(path)) await this.adapter.remove(path)
    }
  }

  async appendAttempt(lessonId: string, attempt: Attempt): Promise<void> {
    await this.ensureDirs()
    const path = normalizePath(`${PRACTICE}/${lessonId}.jsonl`)
    const line = `${JSON.stringify(attempt)}\n`
    if (await this.adapter.exists(path)) await this.adapter.append(path, line)
    else await this.adapter.write(path, line)
  }

  async loadAttempts(lessonId: string): Promise<Attempt[]> {
    const path = normalizePath(`${PRACTICE}/${lessonId}.jsonl`)
    if (!(await this.adapter.exists(path))) return []
    const text = await this.adapter.read(path)
    return text
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => JSON.parse(line) as Attempt)
  }

  /** `app://…` URL the audio element can play, including on mobile. */
  resourceUrl(path: string): string {
    return this.adapter.getResourcePath(normalizePath(path))
  }

  /**
   * Reads the non-secret settings. `apiKey` may still be present in files
   * written by 0.1.0; the caller migrates it to the keychain and then calls
   * `saveConfig`, which drops it.
   */
  async loadConfig(): Promise<StoredConfig> {
    if (!(await this.adapter.exists(CONFIG))) return { ...DEFAULT_CONFIG }
    try {
      const parsed = JSON.parse(await this.adapter.read(CONFIG)) as Partial<StoredConfig>
      return {
        baseUrl: parsed.baseUrl ?? DEFAULT_CONFIG.baseUrl,
        model: parsed.model ?? DEFAULT_CONFIG.model,
        asrModel: parsed.asrModel ?? DEFAULT_CONFIG.asrModel,
        asrBackend: parsed.asrBackend === 'webgpu' ? 'webgpu' : DEFAULT_CONFIG.asrBackend,
        ttsBackend: parsed.ttsBackend === 'webgpu' ? 'webgpu' : DEFAULT_CONFIG.ttsBackend,
        ttsVoice: parsed.ttsVoice ?? DEFAULT_CONFIG.ttsVoice,
        apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : undefined,
      }
    } catch {
      return { ...DEFAULT_CONFIG }
    }
  }

  async saveConfig(config: Config): Promise<void> {
    await this.ensureDirs()
    const safe: Config = {
      baseUrl: config.baseUrl,
      model: config.model,
      asrModel: config.asrModel,
      asrBackend: config.asrBackend,
      ttsBackend: config.ttsBackend,
      ttsVoice: config.ttsVoice,
    }
    await this.adapter.write(CONFIG, JSON.stringify(safe, null, 2))
  }

  /** Stable per-device id, so practice files from two devices never collide. */
  deviceId(): string {
    let id = localStorage.getItem(DEVICE_KEY)
    if (id === null || id === '') {
      id =
        typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2)}`
      localStorage.setItem(DEVICE_KEY, id)
    }
    return id
  }
}
