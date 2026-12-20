import { AlertTriangle, ArrowLeft, RotateCcw } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
  title?: string
  onBack?: () => void
  backLabel?: string
}

interface ErrorBoundaryState {
  hasError: boolean
  errorMessage: string
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Erro inesperado ao renderizar esta seção.',
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary capturou um erro:', error, info)
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' })
    this.props.onBack?.()
  }

  private handleReload = () => {
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div
        role="alert"
        className="mx-auto my-8 max-w-xl rounded-2xl border border-rose-500/35 bg-[#14121d] p-6 text-center shadow-xl shadow-black/40 sm:p-8"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/12 text-rose-300">
          <AlertTriangle className="h-6 w-6" />
        </div>

        <h2 className="font-display text-xl font-semibold text-[#f3f1f8]">
          {this.props.title ?? 'Algo deu errado nesta seção'}
        </h2>
        <p className="mt-2 text-sm text-[#a199b5]">
          Ocorreu uma falha ao exibir estes dados (por exemplo, um registro incompleto
          vindo de um backup JSON). Seus outros dados continuam seguros no IndexedDB.
        </p>

        <pre className="mt-4 max-h-28 overflow-auto rounded-lg border border-[#2a2438] bg-[#0b0a10] p-3 text-left text-xs text-rose-200">
          {this.state.errorMessage}
        </pre>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {this.props.onBack && (
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 rounded-lg border border-[#2a2438] bg-[#0b0a10] px-4 py-2 text-sm font-medium text-[#f3f1f8] transition-colors hover:border-[var(--accent-border)] hover:bg-[#1c1829]"
            >
              <ArrowLeft className="h-4 w-4" />
              {this.props.backLabel ?? 'Voltar'}
            </button>
          )}

          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <RotateCcw className="h-4 w-4" />
            Recarregar
          </button>
        </div>
      </div>
    )
  }
}
