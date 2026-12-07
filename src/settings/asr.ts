import { ProgressBarComponent, Setting } from 'obsidian'
import type { ButtonComponent, DropdownComponent } from 'obsidian'
import type EnglishLearningPlugin from '../main'
import { ASR_MODELS } from '../core/models/catalog'
import { isModelCached, removeModelCache } from '../platform/speech/cache'
import { warmupAsr } from '../platform/speech/asr'
import { heading, statusLine } from './ui'
import { confirmDestructive } from './confirm'

export function renderAsr(containerEl: HTMLElement, plugin: EnglishLearningPlugin): void {
  heading(containerEl, '语音识别（Whisper）')

  const currentModel = (): string => plugin.getConfig().asrModel
  const setting = new Setting(containerEl).setName('识别模型')
  const describe = (): void => {
    const option = ASR_MODELS.find((model) => model.id === currentModel()) ?? ASR_MODELS[0]
    setting.setDesc(option.note)
  }
  describe()

  const progressWrap = containerEl.createDiv()
  progressWrap.hidden = true
  const progress = new ProgressBarComponent(progressWrap)
  progress.setValue(0)

  const status = statusLine(containerEl)

  const ui: {
    dropdown?: DropdownComponent
    download?: ButtonComponent
    cancel?: ButtonComponent
    remove?: ButtonComponent
    voice?: DropdownComponent
  } = {}
  let controller: AbortController | null = null
  let downloading = false

  const refresh = async (): Promise<void> => {
    status.setText('检查缓存…')
    status.setText((await isModelCached(currentModel())) ? '已缓存到本机' : '尚未下载')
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
    progressWrap.hidden = false
    progress.setValue(0)
    status.setText('准备中…')
    try {
      await warmupAsr(
        currentModel(),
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
      ui.remove?.setDisabled(false)
      progressWrap.hidden = true
    }
  }

  setting.addDropdown((component) => {
    ui.dropdown = component
    for (const model of ASR_MODELS) component.addOption(model.id, model.label)
    component.setValue(currentModel())
    component.onChange((value) => {
      void plugin.updateConfig({ asrModel: value }).then(() => {
        describe()
        void refresh()
      })
    })
  })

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
          void removeModelCache(currentModel()).then((removed) => {
            status.setText(removed > 0 ? '已删除本机缓存' : '没有可删除的缓存')
          })
        })
      })
  })

  void refresh()
}
