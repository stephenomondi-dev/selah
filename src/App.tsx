import React, { useState, useEffect, createContext, useContext, lazy, Suspense } from 'react'
import { AppProvider, useApp } from './context/AppContext'
import { ToastProvider } from './context/ToastContext'
import { getCurrentUser } from './lib/supabase'
import type { Tab } from './types'
import { Home, Book, Crown, Shield, BookOpen, Settings, Moon, Sun, MessageSquare, Loader2 } from 'lucide-react'
import ErrorBoundary from './components/ErrorBoundary'
import Sanctuary from './pages/Sanctuary'
import Deeds from './pages/Deeds'
import Eternity from './pages/Eternity'
import ShieldPage from './pages/Shield'
import Journal from './pages/Journal'
import Landing from './pages/Landing'
import Terms from './pages/Terms'
import Privacy from './pages/Privacy'
import Admin from './pages/Admin'
import ContactModal from './components/ContactModal'

const SettingsModal = lazy(() => import('./components/SettingsModal'))
const ChatModal = lazy(() => import('./components/ChatModal'))

interface NavigationContextType {
  navigateTo: (tab: Tab) => void
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined)

export const useNavigation = (): NavigationContextType => {
  const context = useContext(NavigationContext)
  if (!context) {
    throw new Error('useNavigation must be used within a NavigationProvider')
  }
  return context
}

const tabConfig = [
  { id: 'sanctuary' as Tab, label: 'Sanctuary', icon: Home },
  { id: 'deeds' as Tab, label: 'Deeds', icon: Book },
  { id: 'eternity' as Tab, label: 'Eternity', icon: Crown },
  { id: 'shield' as Tab, label: 'Shield', icon: Shield },
  { id: 'journal' as Tab, label: 'Journal', icon: BookOpen },
]

const AppContent: React.FC = () => {
  const { theme, setTheme } = useApp()
  const [activeTab, setActiveTab] = useState<Tab>('sanctuary')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)
  const [navigateToTab, setNavigateToTab] = useState<Tab | null>(null)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [currentPath, setCurrentPath] = useState<string>('')

  // Normalize path (remove /selah prefix for XAMPP)
  const normalizePath = (path: string): string => {
    return path.replace(/^\/selah/, '') || '/'
  }

  // Get current route from hash or pathname
  const getCurrentRoute = (): string => {
    if (window.location.hash) {
      return window.location.hash.replace('#', '')
    }
    return normalizePath(window.location.pathname)
  }

  useEffect(() => {
    const checkAuth = async () => {
      const user = await getCurrentUser()
      setIsAuthenticated(!!user)
      setIsLoading(false)
    }
    checkAuth()
  }, [])

  // Handle hash and popstate changes
  useEffect(() => {
    const handleRouteChange = () => {
      setCurrentPath(getCurrentRoute())
    }

    window.addEventListener('hashchange', handleRouteChange)
    window.addEventListener('popstate', handleRouteChange)
    
    // Initial route
    setCurrentPath(getCurrentRoute())

    return () => {
      window.removeEventListener('hashchange', handleRouteChange)
      window.removeEventListener('popstate', handleRouteChange)
    }
  }, [])

  useEffect(() => {
    if (navigateToTab) {
      setActiveTab(navigateToTab)
      setNavigateToTab(null)
    }
  }, [navigateToTab])

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'night') {
      root.classList.add('dark')
      document.body.style.backgroundColor = '#1a1a2e'
      document.body.style.color = '#F3EFE6'
    } else {
      root.classList.remove('dark')
      document.body.style.backgroundColor = '#e8e6e3'
      document.body.style.color = '#1A1918'
    }
  }, [theme])

  const toggleTheme = () => {
    setTheme(theme === 'night' ? 'day' : 'night')
  }

  const navigateTo = (tab: Tab) => {
    setNavigateToTab(tab)
  }

  const renderPage = () => {
    switch (activeTab) {
      case 'sanctuary':
        return <Sanctuary />
      case 'deeds':
        return <Deeds />
      case 'eternity':
        return <Eternity />
      case 'shield':
        return <ShieldPage />
      case 'journal':
        return <Journal />
      default:
        return <Sanctuary />
    }
  }

  const bgColor = theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'
  const surfaceColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const textColor = theme === 'night' ? 'text-night-text' : 'text-day-ink'
  const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'
  const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'
  const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
  const outerBgColor = theme === 'night' ? 'bg-[#1a1a2e]' : 'bg-[#e8e6e3]'
  const frameBorderColor = theme === 'night' ? 'border-night-muted/30' : 'border-day-sage/30'

  // Show loading state while checking auth
  if (isLoading) {
    return (
      <div className={`${outerBgColor} ${textColor} min-h-screen flex items-center justify-center`}>
        <Loader2 size={48} className="animate-spin text-night-gold" />
      </div>
    )
  }

  // Handle static pages via hash routing
  if (currentPath === '/terms' || currentPath === '#/terms') {
    return <Terms />
  }

  if (currentPath === '/privacy' || currentPath === '#/privacy') {
    return <Privacy />
  }

  // Handle admin portal (has its own auth check)
  if (currentPath === '/admin' || currentPath === '#/admin') {
    return <Admin />
  }

  // Show landing page if not authenticated
  if (!isAuthenticated) {
    return <Landing />
  }

  return (
    <NavigationContext.Provider value={{ navigateTo }}>
      <div className={`${outerBgColor} ${textColor} min-h-screen flex items-center justify-center p-0 md:p-8`}>
        <div className={`${bgColor} max-w-[430px] w-full mx-auto min-h-screen md:min-h-[850px] md:max-h-[900px] relative flex flex-col md:rounded-[2.5rem] md:border md:shadow-2xl ${frameBorderColor} overflow-hidden`}>
          <header className={`${surfaceColor} sticky top-0 z-40 border-b ${borderColor}`}>
            <div className="flex items-center justify-between px-4 py-3">
              <h1 className="font-display text-xl font-semibold tracking-wide">
                <span className={goldColor}>Selah</span>
              </h1>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setChatOpen(true)}
                  className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                  aria-label="Ask Selah"
                >
                  <MessageSquare size={20} />
                </button>
                <button
                  onClick={toggleTheme}
                  className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                  aria-label="Toggle theme"
                >
                  {theme === 'night' ? <Sun size={20} /> : <Moon size={20} />}
                </button>
                <button
                  onClick={() => setSettingsOpen(true)}
                  className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                  aria-label="Settings"
                >
                  <Settings size={20} />
                </button>
              </div>
            </div>
          </header>

        <main className="flex-1 overflow-y-auto pb-24">
          <ErrorBoundary theme={theme}>
            {renderPage()}
          </ErrorBoundary>
        </main>

        <nav className={`${surfaceColor} bottom-nav border-t ${borderColor}`}>
          <div className="max-w-[430px] mx-auto">
            <div className="flex items-center justify-around py-2">
              {tabConfig.map((tab) => {
                const Icon = tab.icon
                const isActive = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors ${
                      isActive
                        ? `${goldColor} bg-black/5 dark:bg-white/10`
                        : `${mutedColor} hover:bg-black/5 dark:hover:bg-white/10`
                    }`}
                  >
                    <Icon size={20} />
                    <span className="text-xs font-medium">{tab.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </nav>

        <Suspense fallback={
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className={`${surfaceColor} p-4 rounded-xl flex items-center gap-2 ${textColor}`}>
              <Loader2 size={20} className="animate-spin" />
              <span className="text-sm">Loading...</span>
            </div>
          </div>
        }>
          <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
          <ChatModal isOpen={chatOpen} onClose={() => setChatOpen(false)} theme={theme} />
          <ContactModal isOpen={contactOpen} onClose={() => setContactOpen(false)} theme={theme} />
        </Suspense>
        </div>
      </div>
    </NavigationContext.Provider>
  )
}

const App: React.FC = () => {
  return (
    <AppProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </AppProvider>
  )
}

export default App
