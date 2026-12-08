/** `APICallError` carries the HTTP status; other failures do not. */
interface StatusError {
  statusCode?: number
}

/**
 * Turn an AI SDK failure into one actionable sentence. The panel is used
 * without a terminal, so the text has to say what to fix, not just "error".
 */
export function askErrorText(error: Error): string {
  const status = (error as StatusError).statusCode
  if (status === 401 || status === 403) return 'API key 无效或没有权限，去设置里检查一下。'
  if (status === 404) return '接口地址不对，检查设置里的 Base URL。'
  if (status === 429) return '请求太频繁了，稍等一下再试。'
  if (status !== undefined && status >= 500) return `模型服务暂时不可用（${status}），稍后再试。`
  if (status === undefined) return '连不上模型，检查网络和 Base URL。'
  return `请求失败（${status}）。`
}
