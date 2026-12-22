import type { App } from 'obsidian'
import { normalizePath } from 'obsidian'
import type { Attempt, Config, Lesson, PracticeRun, PracticeState } from '../types'
import { parseAttempt } from '../core/practice/attempts'
import { parsePracticeState, recordCompletion } from '../core/practice/runs'
import { normalizePlaybackRate } from '../core/practice/dictation'
import { mergeConfigCopies, parseVaultCopy, safeConfig } from './config'
import type { ResolvedConfig, VaultCopy } from './config'
import { readConfigMirror, saveConfigMirror } from './configMirror'
import { loadWrongCards as readBoard, updateWrongCards as writeBoard } from './wrongbook'
import type { WrongCardsSnapshot } from './wrongbook'
import type { WrongCard } from '../core/wrongbook/cards'

/**
 * Everything the app owns lives under one synced folder in the vault. The
 * folder keeps its pre-rename name so existing lessons are not orphaned; the
 * plugin id and display name are independent of it.
 */
export const ROOT = 'EnglishLearning'
const LESSONS = `${ROOT}/lessons`
const PRACTICE = `${ROOT}/practice`
const MEDIA = `${ROOT}/media`
const CONFIG = `${ROOT}/config.json`
/** Practice speed is per device, so it never enters the synced config file. */
const PLAYBACK_RATE_KEY = 'english-learning-playback-rate'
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
      `${PRACTICE}/${lesson.id}.runs.json`,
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
    const attempts: Attempt[] = []
    for (const line of text.split('\n')) {
      if (line.trim() === '') continue
      try {
        // One corrupt line must not hide the rest of the practice history.
        const attempt = parseAttempt(JSON.parse(line) as unknown)
        if (attempt !== null) attempts.push(attempt)
      } catch {
        // Ignore unreadable JSONL lines; the remaining rows still load.
      }
    }
    return attempts
  }

  async loadPracticeState(lessonId: string): Promise<PracticeState> {
    const path = normalizePath(`${PRACTICE}/${lessonId}.runs.json`)
    if (!(await this.adapter.exists(path))) return { runs: {}, completed: {} }
    try {
      return parsePracticeState(JSON.parse(await this.adapter.read(path)) as unknown)
    } catch {
      // A half-synced run file must not block practice.
      return { runs: {}, completed: {} }
    }
  }

  async savePracticeRun(run: PracticeRun): Promise<void> {
    await this.ensureDirs()
    const state = await this.loadPracticeState(run.lessonId)
    state.runs[run.kind] = run
    await this.writePracticeState(run.lessonId, state)
  }

  /** Marks a run completed and counts it once, even when finish retries. */
  async completePracticeRun(run: PracticeRun): Promise<void> {
    await this.ensureDirs()
    const state = await this.loadPracticeState(run.lessonId)
    await this.writePracticeState(run.lessonId, recordCompletion(state, run))
  }

  private async writePracticeState(lessonId: string, state: PracticeState): Promise<void> {
    const path = normalizePath(`${PRACTICE}/${lessonId}.runs.json`)
    await this.adapter.write(path, JSON.stringify(state, null, 2))
  }

  /** The wrong-answer whiteboard: one file of `{ id, content, trained, mastered }`. */
  loadWrongCards(): Promise<WrongCardsSnapshot> {
    return readBoard(this.app)
  }

  updateWrongCards(change: (cards: WrongCard[]) => WrongCard[]): Promise<WrongCardsSnapshot> {
    return writeBoard(this.app, change)
  }

  /** `app://…` URL the audio element can play, including on mobile. */
  resourceUrl(path: string): string {
    return this.adapter.getResourcePath(normalizePath(path))
  }

  /**
   * Reads the non-secret settings. `apiKey` may still be present in files
   * written by 0.1.0; the caller migrates it to the keychain and then calls
   * `saveConfig`, which drops it.
   *
   * The result is merged field by field (`platform/config.ts`): this device
   * keeps its own Whisper/Kokoro choices, shared fields follow the newest
   * copy. Nothing here writes defaults into the vault.
   */
  async loadConfig(): Promise<ResolvedConfig & { apiKey?: string }> {
    const exists = await this.configFileExists()
    const fromVault = await this.readConfigFile()
    const merged = mergeConfigCopies(fromVault, readConfigMirror(this.app))
    // Record what this device resolved, so a later unreadable vault cannot
    // change it. The timestamp is the winner's, not "now": stamping now would
    // make this device's copy outrank every future change from another device.
    saveConfigMirror(this.app, merged.config, merged.savedAt)
    const apiKey = fromVault?.apiKey
    return {
      ...merged,
      // A legacy key in the vault file must still reach the keychain migration.
      ...(apiKey === undefined ? {} : { apiKey }),
      incomplete: exists && fromVault === null,
    }
  }

  private async configFileExists(): Promise<boolean> {
    try {
      return await this.adapter.exists(CONFIG)
    } catch {
      return false
    }
  }

  /**
   * The vault is the source of truth, but iCloud can briefly expose a file as
   * missing/empty while it downloads. Retry before falling back to the mirror.
   */
  private async readConfigFile(): Promise<VaultCopy | null> {
    if (!(await this.configFileExists())) return null
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const raw = await this.adapter.read(CONFIG)
        if (raw.trim() === '') throw new Error('config is empty')
        return parseVaultCopy(JSON.parse(raw) as unknown)
      } catch {
        if (attempt < 2) {
          await new Promise((resolve) => window.setTimeout(resolve, 200 * (attempt + 1)))
        }
      }
    }
    return null
  }

  /**
   * Merge only the changed field(s) into the newest copy; a stale device must
   * not overwrite model choices it did not edit. An unreadable vault copy is
   * never overwritten with in-memory defaults.
   */
  async updateConfig(patch: Partial<Config>): Promise<void> {
    const latest = await this.loadConfig()
    if (latest.incomplete) {
      throw new Error('读不到已保存的设置，这次改动没有写入；稍后再试。')
    }
    await this.saveConfig({ ...latest.config, ...patch })
  }

  loadPlaybackRate(): number {
    return normalizePlaybackRate(this.app.loadLocalStorage(PLAYBACK_RATE_KEY))
  }

  savePlaybackRate(rate: number): void {
    this.app.saveLocalStorage(PLAYBACK_RATE_KEY, normalizePlaybackRate(rate))
  }

  async saveConfig(config: Config): Promise<void> {
    const savedAt = new Date().toISOString()
    const safe = { ...safeConfig(config), savedAt }
    // Synchronous, so a reload between the change and the vault write still
    // keeps the chosen models.
    saveConfigMirror(this.app, safe, savedAt)
    await this.ensureDirs()
    await this.adapter.write(CONFIG, JSON.stringify(safe, null, 2))
  }
}
