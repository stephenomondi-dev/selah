import React, { useState } from 'react'
import { Check, X, CreditCard, Sparkles, Crown, Zap } from 'lucide-react'
import { TIERS, type TierId } from '../config/tiers'
import { supabase } from '../lib/supabase'

interface UpgradeModalProps {
  isOpen: boolean
  onClose: () => void
  currentTier?: string
}

const UpgradeModal: React.FC<UpgradeModalProps> = ({ isOpen, onClose, currentTier }) => {
  const [isStartingCheckout, setIsStartingCheckout] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [kesAmounts, setKesAmounts] = useState<Partial<Record<TierId, number>>>({})
  const [fxRate, setFxRate] = useState<number | null>(null)
  const [isFetchingRates, setIsFetchingRates] = useState(false)

  // Fetch FX rates when modal opens
  React.useEffect(() => {
    if (isOpen) {
      const fetchRates = async () => {
        setIsFetchingRates(true)
        try {
          const apiBase = import.meta.env.VITE_API_URL
          const res = await fetch(`${apiBase}/api/billing/rates`)

          if (res.ok) {
            const data = await res.json()
            setKesAmounts(data.kes_amounts)
            setFxRate(data.fx_rate)
          }
        } catch (e) {
          console.error('Failed to fetch FX rates:', e)
        } finally {
          setIsFetchingRates(false)
        }
      }

      fetchRates()
    }
  }, [isOpen])

  const handleCheckout = async (tierId: TierId) => {
    setIsStartingCheckout(true)
    setMessage(null)

    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) {
        setMessage({ type: 'error', text: 'Please sign in first to upgrade.' })
        return
      }

      const apiBase = import.meta.env.VITE_API_URL
      const res = await fetch(`${apiBase}/api/billing/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ provider: 'intasend', tier: tierId }),
      })

      if (!res.ok) {
        const errorData = await res.json()
        const errorMessage = errorData.details
          ? `${errorData.error} (${errorData.status}): ${errorData.details}`
          : `${errorData.error} (${errorData.status})` || 'Checkout failed'
        throw new Error(errorMessage)
      }

      const data = await res.json()
      if (data.url) {
        window.location.href = data.url
      } else {
        setMessage({ type: 'error', text: 'Could not start checkout. Please try again.' })
      }
    } catch (err) {
      console.error('Checkout error:', err)
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Could not start checkout. Please try again.' })
    } finally {
      setIsStartingCheckout(false)
    }
  }

  if (!isOpen) return null

  const getTierIcon = (tierId: TierId) => {
    switch (tierId) {
      case 'starter':
        return <Sparkles className="w-5 h-5" />
      case 'pro':
        return <Crown className="w-5 h-5" />
      case 'lifetime':
        return <Zap className="w-5 h-5" />
      default:
        return <CreditCard className="w-5 h-5" />
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-5xl bg-night-surface rounded-3xl shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden border border-night-muted/20">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-night-muted/20 shrink-0">
          <div>
            <h2 className="font-display text-2xl font-semibold text-night-text">Upgrade Your Journey</h2>
            <p className="text-night-muted text-sm mt-1">Choose a plan that fits your spiritual growth</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-night-bg transition-colors text-night-muted hover:text-night-text"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Message */}
        {message && (
          <div className={`px-6 py-3 shrink-0 ${
            message.type === 'success' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'
          }`}>
            <p className="text-sm">{message.text}</p>
          </div>
        )}

        {/* Tier Cards */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid md:grid-cols-3 gap-6">
            {Object.values(TIERS)
              .filter(tier => tier.requiresPayment)
              .map((tier) => {
                const isCurrentTier = currentTier === tier.id
                const isDisabled = isStartingCheckout

                return (
                  <div
                    key={tier.id}
                    className={`relative p-6 rounded-2xl border-2 transition-all ${
                      isCurrentTier
                        ? 'border-night-gold bg-night-gold/5'
                        : 'border-night-muted/20 bg-night-bg hover:border-night-gold/50'
                    }`}
                  >
                    {isCurrentTier && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                        <span className="bg-night-gold text-white text-xs font-medium px-3 py-1 rounded-full">
                          Current Plan
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-3 mb-4">
                      <div className={`p-2 rounded-lg ${
                        tier.id === 'pro' ? 'bg-night-gold/20 text-night-gold' :
                        tier.id === 'lifetime' ? 'bg-purple-500/20 text-purple-400' :
                        'bg-blue-500/20 text-blue-400'
                      }`}>
                        {getTierIcon(tier.id)}
                      </div>
                      <div>
                        <h3 className="font-display text-lg font-semibold text-night-text">{tier.name}</h3>
                        <p className="text-night-muted text-xs">{tier.description}</p>
                      </div>
                    </div>

                    <div className="mb-6">
                      <span className="text-3xl font-display font-semibold text-night-gold">{tier.price}</span>
                      <span className="text-night-muted text-sm ml-2">{tier.period}</span>
                      {kesAmounts[tier.id] !== undefined && (
                        <div className="text-night-muted text-xs mt-1">
                          ≈ KES {kesAmounts[tier.id]!.toLocaleString()}
                          {fxRate && <span className="ml-1 opacity-70">({fxRate.toFixed(2)} KES/USD)</span>}
                        </div>
                      )}
                      {isFetchingRates && kesAmounts[tier.id] === undefined && (
                        <div className="text-night-muted text-xs mt-1">Loading rate...</div>
                      )}
                    </div>

                    <ul className="space-y-3 mb-6">
                      {tier.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2 text-sm">
                          <Check size={16} className="text-night-gold mt-0.5 flex-shrink-0" />
                          <span className="text-night-muted">{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <button
                      onClick={() => handleCheckout(tier.id)}
                      disabled={isDisabled || isCurrentTier}
                      className={`w-full py-3 rounded-lg font-medium text-sm transition-all ${
                        isCurrentTier
                          ? 'bg-night-muted/20 text-night-muted cursor-not-allowed'
                          : tier.id === 'pro' || tier.id === 'lifetime'
                          ? 'bg-night-gold text-white hover:bg-night-gold/90'
                          : 'border border-night-gold text-night-gold hover:bg-night-gold/10'
                      } ${isDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      {isStartingCheckout ? 'Starting checkout...' : isCurrentTier ? 'Current Plan' : 'Upgrade'}
                    </button>
                  </div>
                )
              })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-night-muted/20 shrink-0 text-center">
          <p className="text-night-muted text-xs">
            Secure payments powered by IntaSend. Cancel anytime from Settings.
          </p>
        </div>
      </div>
    </div>
  )
}

export default UpgradeModal
