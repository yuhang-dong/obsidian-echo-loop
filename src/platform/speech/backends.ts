/**
 * WebGPU capability probe for the settings page. Obsidian runs on Chromium, so
 * macOS can expose WebGPU (Metal) even though the current pipeline stays on
 * WASM; the probe answers "could we use it here?" without changing inference.
 */
interface GpuAdapterInfo {
  description?: string
  device?: string
  vendor?: string
  architecture?: string
}

interface GpuLike {
  requestAdapter(options?: { powerPreference?: string }): Promise<{ info?: GpuAdapterInfo } | null>
}

function gpuFromNavigator(): GpuLike | undefined {
  return (navigator as Navigator & { gpu?: GpuLike }).gpu
}

export async function describeBackends(): Promise<string> {
  const gpu = gpuFromNavigator()
  if (gpu === undefined) {
    return 'WebGPU 不可用（当前 WebView 没有 navigator.gpu），只能使用 WASM'
  }
  try {
    const adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' })
    if (adapter === null) {
      return 'WebGPU 不可用（没有可用的 GPU 适配器），只能使用 WASM'
    }
    const info = adapter.info
    const name =
      [info?.description, info?.device, info?.vendor].find(
        (value) => typeof value === 'string' && value.trim() !== '',
      ) ?? 'GPU'
    return `WebGPU 可用（${name}）`
  } catch (failure) {
    const message = failure instanceof Error ? failure.message : String(failure)
    return `WebGPU 不可用（初始化失败：${message}），只能使用 WASM`
  }
}
