import { useEffect, useState } from 'react'
import { Download, Share2, X } from 'lucide-react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface InstallButtonProps {
  theme: 'night' | 'day'
}

export function InstallButton({ theme }: InstallButtonProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showIosTip, setShowIosTip] = useState(false)

  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent)
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  if (isStandalone) return null

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === 'accepted') {
        setDeferredPrompt(null)
      }
    } else if (isIos) {
      setShowIosTip((prev) => !prev)
    }
  }

  if (!deferredPrompt && !isIos) return null

  const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'
  const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
  const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'

  return (
    <div className="space-y-2">
      <button
        onClick={handleInstallClick}
        className={`w-full flex items-center justify-center gap-2 p-4 rounded-xl ${bgColor} border ${borderColor} ${goldColor} hover:opacity-80 transition-opacity`}
        type="button"
      >
        {deferredPrompt ? <Download size={18} /> : <Share2 size={18} />}
        <span className="text-sm font-medium">Install App</span>
      </button>
      {showIosTip && (
        <div className={`${bgColor} p-3 rounded-lg border ${borderColor}`}>
          <div className="flex items-start justify-between gap-2">
            <p className={`text-sm ${mutedColor}`}>
              Tap <strong className={goldColor}>Share</strong> at the bottom of Safari, then{' '}
              <strong className={goldColor}>Add to Home Screen</strong>.
            </p>
            <button
              onClick={() => setShowIosTip(false)}
              className={`p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
