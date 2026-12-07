interface GpuLike {
  requestAdapter(): Promise<unknown | null>
}

/**
 * Probe before any fp16/fp32 download. A worker created during startup may not
 * see an adapter yet, and a missing adapter must not cost hundreds of MB.
 */
export async function webGpuAvailable(): Promise<boolean> {
  const gpu = (navigator as unknown as { gpu?: GpuLike }).gpu
  if (gpu === undefined) return false
  try {
    return (await gpu.requestAdapter()) !== null
  } catch {
    return false
  }
}
