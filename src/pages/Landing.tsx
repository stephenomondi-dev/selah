import React, { useState, useEffect } from 'react'
import { Sparkles, Shield, BookOpen, Check } from 'lucide-react'
import { signIn, signUp, getCurrentUser } from '../lib/supabase'

const Landing: React.FC = () => {
  const [isSignIn, setIsSignIn] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [isStandalone, setIsStandalone] = useState(false)

  useEffect(() => {
    // Check if running in standalone mode (PWA)
    setIsStandalone(window.matchMedia('(display-mode: standalone)').matches)
    
    // Check if user is already authenticated
    const checkAuth = async () => {
      const user = await getCurrentUser()
      if (user) {
        window.location.href = '/app'
      }
    }
    checkAuth()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setMessage(null)

    try {
      if (isSignIn) {
        const { error } = await signIn(email, password)
        if (error) throw error
        setMessage({ type: 'success', text: 'Signed in successfully!' })
        setTimeout(() => window.location.href = '/app', 1000)
      } else {
        const { error } = await signUp(email, password, fullName)
        if (error) throw error
        setMessage({ type: 'success', text: 'Account created! You can now sign in.' })
        setIsSignIn(true)
      }
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message || 'Authentication failed' })
    } finally {
      setLoading(false)
    }
  }

  if (isStandalone) {
    // If in standalone PWA mode, redirect to app
    window.location.href = '/app'
    return null
  }

  return (
    <div className="min-h-screen bg-night-bg text-night-text">
      {/* Hero Section */}
      <div className="max-w-6xl mx-auto px-4 py-16">
        <div className="text-center mb-16">
          <h1 className="font-display text-5xl md:text-6xl font-semibold text-night-gold mb-4">
            Selah: Before the Throne
          </h1>
          <p className="text-xl text-night-muted max-w-2xl mx-auto">
            Your daily spiritual companion for reflection, growth, and intimate communion with God.
          </p>
        </div>

        {/* Features */}
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          <div className="bg-night-surface p-6 rounded-2xl border border-night-muted/20">
            <Sparkles className="text-night-gold mb-4" size={32} />
            <h3 className="font-display text-xl font-semibold mb-2">AI-Powered Guidance</h3>
            <p className="text-night-muted">
              Context-aware spiritual insights tailored to your journey, with Bible-based wisdom and practical takeaways.
            </p>
          </div>
          <div className="bg-night-surface p-6 rounded-2xl border border-night-muted/20">
            <Shield className="text-night-gold mb-4" size={32} />
            <h3 className="font-display text-xl font-semibold mb-2">Shield Against Temptation</h3>
            <p className="text-night-muted">
              Track purity streaks, prayer rhythms, and receive encouragement through daily check-ins and scripture memory.
            </p>
          </div>
          <div className="bg-night-surface p-6 rounded-2xl border border-night-muted/20">
            <BookOpen className="text-night-gold mb-4" size={32} />
            <h3 className="font-display text-xl font-semibold mb-2">Scripture Memory</h3>
            <p className="text-night-muted">
              Build a treasury of memorized verses with mastery tracking, spaced repetition, and easy review tools.
            </p>
          </div>
        </div>

        {/* Auth Section */}
        <div className="max-w-md mx-auto bg-night-surface p-8 rounded-2xl border border-night-muted/20">
          <div className="flex mb-6">
            <button
              onClick={() => setIsSignIn(true)}
              className={`flex-1 py-2 text-center font-medium transition-colors ${
                isSignIn ? 'text-night-gold border-b-2 border-night-gold' : 'text-night-muted'
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => setIsSignIn(false)}
              className={`flex-1 py-2 text-center font-medium transition-colors ${
                !isSignIn ? 'text-night-gold border-b-2 border-night-gold' : 'text-night-muted'
              }`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isSignIn && (
              <div>
                <label className="block text-sm font-medium text-night-muted mb-2">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  className="w-full p-3 bg-night-bg border border-night-muted/20 rounded-lg text-night-text"
                  required={!isSignIn}
                />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-night-muted mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full p-3 bg-night-bg border border-night-muted/20 rounded-lg text-night-text"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-night-muted mb-2">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full p-3 bg-night-bg border border-night-muted/20 rounded-lg text-night-text"
                required
                minLength={6}
              />
            </div>

            {message && (
              <div className={`p-3 rounded-lg text-sm ${
                message.type === 'success' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
              }`}>
                {message.text}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-night-gold text-white rounded-lg font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Processing...' : isSignIn ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          {!isSignIn && (
            <p className="text-xs text-night-muted mt-4 text-center">
              New accounts receive 100 free credits to try AI features.
            </p>
          )}
        </div>

        {/* Pricing/Teaser */}
        <div className="max-w-3xl mx-auto mt-16 text-center">
          <h2 className="font-display text-2xl font-semibold text-night-gold mb-6">
            Credit-Based AI Features
          </h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-night-surface p-6 rounded-2xl border border-night-muted/20">
              <h3 className="font-semibold mb-2">Free Tier</h3>
              <p className="text-3xl font-display text-night-gold mb-4">100 credits</p>
              <ul className="text-left text-sm text-night-muted space-y-2">
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-night-gold mt-0.5" />
                  <span>AI-powered spiritual guidance</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-night-gold mt-0.5" />
                  <span>Journal and deed tracking</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-night-gold mt-0.5" />
                  <span>Scripture memory deck</span>
                </li>
              </ul>
            </div>
            <div className="bg-night-surface p-6 rounded-2xl border border-night-gold/30">
              <h3 className="font-semibold mb-2">Starter Pack</h3>
              <p className="text-3xl font-display text-night-gold mb-4">1000 credits</p>
              <ul className="text-left text-sm text-night-muted space-y-2">
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-night-gold mt-0.5" />
                  <span>Everything in Free</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-night-gold mt-0.5" />
                  <span>Extended AI conversations</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check size={16} className="text-night-gold mt-0.5" />
                  <span>Priority support</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Landing
