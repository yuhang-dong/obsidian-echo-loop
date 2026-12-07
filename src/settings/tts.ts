import { ProgressBarComponent, Setting } from 'obsidian'
import type { ButtonComponent, DropdownComponent } from 'obsidian'
import type EnglishLearningPlugin from '../main'
import { TTS_MODEL, TTS_VOICES } from '../core/models/catalog'
import { isModelCached, removeModelCache } from '../platform/speech/cache'
import { warmupTts } from '../platform/speech/tts'
import { heading, statusLine } from './ui'
import { confirmDestructive } from './confirm'

export function renderTts(containerEl: HTMLElement, plugin: EnglishLearningPlugin): void {
  heading(containerEl, '语音合成（Kokoro）')

  const ui: {
    dropdown?: DropdownComponent
    download?: ButtonComponent
    cancel?: ButtonComponent
    remove?: ButtonComponent
    voice?: DropdownComponent
  } = {}

  const voiceSetting = new Setting(containerEl).setName('音色')
  const describeVoice = (): void => {
    const voice = TTS_VOICES.find((item) => item.id === plugin.getConfig().ttsVoice) ?? TTS_VOICES[0]
    voiceSetting.setDesc(voice.note)
  }
  describeVoice()

  voiceSetting.addDropdown((component) => {
    ui.voice = component
    for (const voice of TTS_VOICES) component.addOption(voice.id, voice.label)
    component.setValue(plugin.getConfig().ttsVoice)
    component.onChange((value) => {
      void plugin.updateConfig({ ttsVoice: value }).then(describeVoice)
    })
  })

  const progressWrap = containerEl.createDiv()
  progressWrap.hidden = true
  const progress = new ProgressBarComponent(progressWrap)
  progress.setValue(0)

  const status = statusLine(containerEl)

  let controller: AbortController | null = null
  let downloading = false

  const refresh = async (): Promise<void> => {
    status.setText('检查缓存…')
    status.setText((await isModelCached(TTS_MODEL)) ? '已缓存到本机' : '尚未下载')
  }

  const start = async (): Promise<void> => {
    if (downloading) return
    downloading = true
    controller = new AbortController()
    ui.download?.setDisabled(true).setButtonText('下载中…')
    ui.cancel?.setDisabled(false)
    if (ui.cancel) ui.cancel.buttonEl.style.display = ''
    ui.remove?.setDisabled(true)
    ui.dropdown?.setDisabled(true)
    ui.voice?.setDisabled(true)
    progressWrap.hidden = false
    progress.setValue(0)
    status.setText('准备中…')
    try {
      await warmupTts(
        (update) => {
          if (typeof update.progress === 'number') {
            progress.setValue(Math.max(0, Math.min(100, update.progress)))
          }
        },
        controller.signal,
      )
      progress.setValue(100)
      status.setText('已缓存到本机')
    } catch (error) {
      const aborted = error instanceof DOMException && error.name === 'AbortError'
      status.setText(aborted ? '已取消' : `下载失败：${error instanceof Error ? error.message : String(error)}`)
      progress.setValue(0)
    } finally {
      downloading = false
      controller = null
      ui.download?.setDisabled(false).setButtonText('下载')
      if (ui.cancel) ui.cancel.buttonEl.style.display = 'none'
      ui.dropdown?.setDisabled(false)
      ui.voice?.setDisabled(false)
      ui.remove?.setDisabled(false)
      progressWrap.hidden = true
    }
  }

  const setting = new Setting(containerEl)
    .setName('Kokoro 模型')
    .setDesc(`${TTS_MODEL} · 约 92MB`)

  setting.addButton((button) => {
    ui.download = button
    button.setButtonText('下载').onClick(() => {
      void start()
    })
  })

  setting.addButton((button) => {
    ui.cancel = button
    button.setButtonText('取消').setDisabled(true)
    button.buttonEl.style.display = 'none'
    button.onClick(() => controller?.abort())
  })

  setting.addButton((button) => {
    ui.remove = button
    if (typeof button.setDestructive === 'function') button.setDestructive()
    else button.setWarning()
    button
      .setButtonText('删除缓存')
      .onClick(() => {
        confirmDestructive(plugin.app, '删除本机缓存？下次使用需要重新下载。', '删除', () => {
          void removeModelCache(TTS_MODEL).then((removed) => {
            status.setText(removed > 0 ? '已删除本机缓存' : '没有可删除的缓存')
          })
        })
      })
  })

  void refresh()
}
