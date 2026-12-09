import { Platform, Setting } from 'obsidian'
import type EnglishLearningPlugin from '../main'
import { TTS_MODEL } from '../core/models/catalog'
import { isModelCached, ttsVariant } from '../platform/speech/cache'
import { heading, statusLine } from './ui'

function platformLabel(): string {
  const os = Platform.isMacOS
    ? 'macOS'
    : Platform.isWin
      ? 'Windows'
      : Platform.isLinux
        ? 'Linux'
        : Platform.isIosApp
          ? 'iOS/iPadOS'
          : Platform.isAndroidApp
            ? 'Android'
            : '未知系统'
  const form = Platform.isDesktopApp ? '桌面' : Platform.isTablet ? '平板' : '手机'
  return `${os} · ${form}`
}

/**
 * A fixed, copyable snapshot for pilot reports. It never includes the API key
 * or vault path, and cache checks are best-effort.
 */
export async function buildDiagnostics(plugin: EnglishLearningPlugin): Promise<string> {
  const config = plugin.getConfig()
  const status = plugin.getConfigStatus()
  const asrVariant = config.asrBackend === 'webgpu' ? 'fp16' : 'quantized'
  const [asrCached, ttsCached] = await Promise.all([
    isModelCached(config.asrModel, asrVariant),
    isModelCached(TTS_MODEL, ttsVariant(config.ttsBackend)),
  ])
  const source = [
    status.source,
    status.savedAt === undefined ? '' : status.savedAt,
    status.incomplete === true ? '读取失败' : '',
  ]
    .filter((part) => part !== '')
    .join(' · ')
  return [
    `Echo Loop ${plugin.manifest.version} (Pilot)`,
    `平台: ${platformLabel()}`,
    `WebGPU API: ${'gpu' in navigator ? '有' : '无'}`,
    `连接: ${config.baseUrl} · ${config.model}`,
    `API key: ${plugin.getApiKey().trim() === '' ? '未设置' : '已设置'}`,
    `配置来源: ${source}`,
    `Whisper: ${config.asrModel} · ${config.asrBackend} · ${asrCached ? '已缓存' : '未缓存'}`,
    `Kokoro: ${TTS_MODEL} · ${config.ttsBackend} · ${ttsCached ? '已缓存' : '未缓存'}`,
    '数据: EnglishLearning/',
  ].join('\n')
}

export function renderAbout(containerEl: HTMLElement, plugin: EnglishLearningPlugin): void {
  heading(containerEl, '关于')
  new Setting(containerEl)
    .setName('版本')
    .setDesc(`${plugin.manifest.version} · Pilot：功能和存储格式仍可能调整。`)

  const status = statusLine(containerEl)
  new Setting(containerEl)
    .setName('诊断信息')
    .setDesc('反馈问题时复制这段信息；不含 API key，也不含 vault 路径。')
    .addButton((button) => {
      button.setButtonText('复制').onClick(async () => {
        button.setDisabled(true)
        button.setButtonText('复制中…')
        try {
          await navigator.clipboard.writeText(await buildDiagnostics(plugin))
          status.setText('已复制到剪贴板')
        } catch (error) {
          status.setText(`复制失败：${error instanceof Error ? error.message : String(error)}`)
        } finally {
          button.setDisabled(false)
          button.setButtonText('复制')
        }
      })
    })
}
