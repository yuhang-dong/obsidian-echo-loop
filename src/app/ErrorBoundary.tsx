import * as React from 'react'

interface Props {
  children: React.ReactNode
}

interface State {
  message: string
}

/**
 * A render error would otherwise unmount the whole leaf and leave a blank tab.
 * Keep the app's data path visible and offer the one action that usually works.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { message: '' }

  static getDerivedStateFromError(error: unknown): State {
    return { message: error instanceof Error ? error.message : String(error) }
  }

  render() {
    if (this.state.message === '') return this.props.children
    return (
      <div className="el-app">
        <div className="el-page">
          <header className="el-topbar">
            <div>
              <h1 className="el-title">页面出错了</h1>
              <p className="el-subtitle">数据还在 vault 里，先重新加载试试。</p>
            </div>
          </header>
          <p className="el-error" role="alert">
            渲染失败：{this.state.message}
          </p>
          <p className="el-hint">
            课程数据仍保存在 vault 的 EnglishLearning/ 文件夹。如果重新加载后仍然出错，请把这条错误和设置里的诊断信息一起反馈。
          </p>
          <div className="el-actions">
            <button
              type="button"
              className="el-btn el-btn--primary"
              onClick={() => window.location.reload()}
            >
              重新加载
            </button>
          </div>
        </div>
      </div>
    )
  }
}
