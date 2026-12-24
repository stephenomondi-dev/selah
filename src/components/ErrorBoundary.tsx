import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { RefreshCw, AlertTriangle } from 'lucide-react'

interface Props {
  children: ReactNode
  theme: 'night' | 'day'
}

interface State {
  hasError: boolean
  error: Error | null
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo)
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null })
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      const { theme } = this.props
      const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
      const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
      const textColor = theme === 'night' ? 'text-night-text' : 'text-day-ink'
      const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'
      const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'

      return (
        <div className="p-4">
          <div className={`${bgColor} ${textColor} rounded-2xl p-6 border ${borderColor} text-center`}>
            <div className="flex justify-center mb-4">
              <div className="p-3 rounded-full bg-red-500/20">
                <AlertTriangle size={32} className="text-red-500" />
              </div>
            </div>
            <h2 className={`font-display text-xl font-semibold ${goldColor} mb-2`}>Something went wrong</h2>
            <p className={`text-sm ${mutedColor} mb-4`}>
              {this.state.error?.message || 'An unexpected error occurred in this tab.'}
            </p>
            <button
              onClick={this.handleReload}
              className="flex items-center justify-center gap-2 w-full p-3 bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity"
            >
              <RefreshCw size={18} />
              Reload Tab
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
