import React, { useState, useEffect } from 'react'
import { Check, ChevronDown, ChevronUp, X, Menu, Book, Heart, Zap, Lock } from 'lucide-react'
import { signIn, getCurrentUser } from '../lib/supabase'
import ContactModal from '../components/ContactModal'
import { TIERS, type TierId } from '../config/tiers'

const Landing: React.FC = () => {
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false)
  const [isContactModalOpen, setIsContactModalOpen] = useState(false)
  const [isSignIn, setIsSignIn] = useState(true)
  const [intendedTier, setIntendedTier] = useState<TierId>('trial')
  const [authStep, setAuthStep] = useState<'account' | 'verify'>('account')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [verificationCode, setVerificationCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true)

  useEffect(() => {

    // Check for intendedTier in URL or sessionStorage
    const urlParams = new URLSearchParams(window.location.search)
    const tierParam = urlParams.get('tier') as TierId
    const storedTier = sessionStorage.getItem('intendedTier') as TierId

    if (tierParam && TIERS[tierParam]) {
      setIntendedTier(tierParam)
      sessionStorage.setItem('intendedTier', tierParam)
    } else if (storedTier && TIERS[storedTier]) {
      setIntendedTier(storedTier)
    }

    const checkAuth = async () => {
      const user = await getCurrentUser()
      setIsCheckingAuth(false)
      if (user) {
        window.location.href = '/app'
      }
    }
    checkAuth()
  }, [])

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setMessage(null)

    try {
      if (isSignIn) {
        // Sign in - no verification check needed for now
        const { error } = await signIn(email, password)
        if (error) {
          console.error('Sign in error:', error)
          throw error
        }
        
        setMessage({ type: 'success', text: 'Signed in successfully!' })
        setTimeout(() => window.location.href = '/app', 1000)
      } else {
        // Sign up - send verification code
        const response = await fetch(`${import.meta.env.VITE_API_URL}/auth/send-verification`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email, type: 'signup' }),
        })

        const verificationData = await response.json()

        if (!response.ok) {
          throw new Error(verificationData.error || 'Failed to send verification code')
        }

        // Store the code hash for verification (temporary, not secure)
        sessionStorage.setItem('verificationCodeHash', verificationData.codeHash)
        
        setMessage({ type: 'success', text: 'Verification code sent to your email!' })
        setAuthStep('verify')
      }
    } catch (error: any) {
      // Log detailed error for debugging
      console.error('Auth error:', error)
      
      // Check if error is "already registered" - switch to verification step
      const errorMessage = error.message || 'Authentication failed'
      if (errorMessage.toLowerCase().includes('already') || errorMessage.toLowerCase().includes('registered') || errorMessage.toLowerCase().includes('user already registered')) {
        // Email already exists - switch to verification/resend flow
        setMessage({ type: 'info', text: 'Email already registered. Please verify your email or sign in.' })
        setAuthStep('verify')
      } else {
        setMessage({ type: 'error', text: errorMessage })
      }
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setMessage(null)

    try {
      // Send verification code with password (for signup) to set it during user creation
      const response = await fetch(`${import.meta.env.VITE_API_URL}/auth/verify-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          email, 
          code: verificationCode,
          password: !isSignIn ? password : undefined, // Only send password for signup
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Invalid verification code')
      }

      // Verification successful - user is now created/updated by the Worker
      // Sign in to get session
      const { error: signInError } = await signIn(email, password)
      if (signInError) {
        // Log detailed error for debugging
        console.error('Sign in error after verification:', signInError)
        throw new Error(signInError.message || 'Failed to sign in after verification')
      }

      // Set selected tier if needed
      if (intendedTier !== 'trial') {
        const signInResult = await signIn(email, password)
        if (signInResult.data.session?.access_token) {
          await fetch(`${import.meta.env.VITE_API_URL}/auth/set-selected-tier`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${signInResult.data.session.access_token}`,
            },
            body: JSON.stringify({ tier: intendedTier }),
          })
        }
      }

      setMessage({ type: 'success', text: 'Email verified! You are now signed in.' })
      setTimeout(() => window.location.href = '/app', 1000)
    } catch (error: any) {
      // Log detailed error for debugging
      console.error('Verification error:', error)
      setMessage({ type: 'error', text: error.message || 'Verification failed' })
    } finally {
      setLoading(false)
    }
  }

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index)
  }

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' })
    }
    setMobileMenuOpen(false)
  }

  const faqs = [
    {
      q: 'What is the 3-day free trial?',
      a: 'New accounts receive 100 free credits and full access to all features for 3 days. After the trial, you can upgrade to a paid tier or continue with the free tier (100 credits, limited features).'
    },
    {
      q: 'How do credits work?',
      a: 'Credits are used for AI-powered spiritual guidance. Each AI conversation consumes credits based on token usage. Free trial and free tier users get 100 credits. Starter gets 1,000/month, Pro gets 3,500/month, and Lifetime gets 1,500/month recurring.'
    },
    {
      q: 'What features are included in each tier?',
      a: 'Free trial/free includes basic AI guidance, journal, deeds, and 10 scripture verses. Starter adds unlimited scripture memory and more credits. Pro includes deep AI context, export, and priority support. Lifetime includes all Pro features with recurring monthly credits.'
    },
    {
      q: 'Can I cancel my subscription?',
      a: 'Yes, you can cancel anytime from Settings. Your subscription remains active until the end of your billing period. Lifetime purchases are one-time and do not auto-renew.'
    },
    {
      q: 'Is my data secure?',
      a: 'Yes. We use Supabase for secure authentication and data storage. Your spiritual journal, prayer requests, and personal data are encrypted and never shared with third parties. Payments are processed through IntaSend with PCI DSS compliance.'
    },
    {
      q: 'How is my spiritual content used?',
      a: 'Your journal entries, prayer requests, and scripture memory are used only to provide personalized AI guidance. We do not share your spiritual content with anyone. You can delete your data at any time.'
    }
  ]

  const sampleScriptures = [
    {
      reference: 'Psalm 46:10',
      text: 'Be still, and know that I am God; I will be exalted among the nations, I will be exalted in the earth.',
      theme: 'Trust & Peace'
    },
    {
      reference: 'Philippians 4:6-7',
      text: 'Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God. And the peace of God, which transcends all understanding, will guard your hearts and your minds in Christ Jesus.',
      theme: 'Anxiety & Prayer'
    },
    {
      reference: '1 Corinthians 10:13',
      text: 'No temptation has overtaken you except what is common to mankind. And God is faithful; he will not let you be tempted beyond what you can bear. But when you are tempted, he will also provide a way out so that you can endure it.',
      theme: 'Temptation & Strength'
    }
  ]

  const sellingPoints = [
    {
      icon: Book,
      title: 'Busyness erodes rhythm',
      description: 'Faith rarely fades all at once; it usually gets crowded out by notifications, fatigue, and unanswered questions.'
    },
    {
      icon: Heart,
      title: 'Information isn\'t formation',
      description: 'Reading a verse once is easy; remembering it, praying through it, and living it out takes structure.'
    },
    {
      icon: Zap,
      title: 'Accountability without guilt',
      description: 'A calm daily space makes it easier to return after hard or distracted seasons.'
    },
    {
      icon: Lock,
      title: 'Private & Secure',
      description: 'Your spiritual journal, prayers, and reflections are encrypted and never shared. Your walk with God stays between you and Him.'
    }
  ]

  // Show loading state while checking auth to prevent flicker
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-night-bg flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-2 border-night-gold border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-night-muted text-sm">Loading...</p>
        </div>
      </div>
    )
  }

  const handleTierSelect = (tierId: TierId) => {
    setIntendedTier(tierId)
    sessionStorage.setItem('intendedTier', tierId)
    setIsAuthModalOpen(true)
    setIsSignIn(false) // Always start with signup for tier selection
  }

  return (
    <div className="min-h-screen bg-night-bg text-night-text">
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 bg-night-bg/95 backdrop-blur-sm border-b border-night-muted/20">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="font-display text-2xl font-semibold text-night-gold">Selah</div>
          
          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-8">
            <button onClick={() => scrollToSection('features')} className="text-night-muted hover:text-night-text transition-colors">Features</button>
            <button onClick={() => scrollToSection('scriptures')} className="text-night-muted hover:text-night-text transition-colors">Scriptures</button>
            <button onClick={() => scrollToSection('how-it-works')} className="text-night-muted hover:text-night-text transition-colors">How It Works</button>
            <button onClick={() => scrollToSection('pricing')} className="text-night-muted hover:text-night-text transition-colors">Pricing</button>
            <button onClick={() => scrollToSection('faq')} className="text-night-muted hover:text-night-text transition-colors">FAQ</button>
          </nav>

          <div className="hidden md:flex items-center gap-4">
            <button
              onClick={() => { setIsAuthModalOpen(true); setIsSignIn(true) }}
              className="text-night-muted hover:text-night-text transition-colors"
            >
              Sign In
            </button>
            <button
              onClick={() => { setIsAuthModalOpen(true); setIsSignIn(false) }}
              className="px-4 py-2 bg-night-gold text-white rounded-lg font-medium hover:opacity-90 transition-opacity"
            >
              Start 3-Day Free Trial
            </button>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden text-night-text"
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-night-surface border-t border-night-muted/20 p-4">
            <nav className="flex flex-col gap-4">
              <button onClick={() => scrollToSection('features')} className="text-left text-night-muted hover:text-night-text transition-colors">Features</button>
              <button onClick={() => scrollToSection('scriptures')} className="text-left text-night-muted hover:text-night-text transition-colors">Scriptures</button>
              <button onClick={() => scrollToSection('how-it-works')} className="text-left text-night-muted hover:text-night-text transition-colors">How It Works</button>
              <button onClick={() => scrollToSection('pricing')} className="text-left text-night-muted hover:text-night-text transition-colors">Pricing</button>
              <button onClick={() => scrollToSection('faq')} className="text-left text-night-muted hover:text-night-text transition-colors">FAQ</button>
              <hr className="border-night-muted/20" />
              <button
                onClick={() => { setIsAuthModalOpen(true); setIsSignIn(true); setMobileMenuOpen(false) }}
                className="text-left text-night-muted hover:text-night-text transition-colors"
              >
                Sign In
              </button>
              <button
                onClick={() => { setIsAuthModalOpen(true); setIsSignIn(false); setMobileMenuOpen(false) }}
                className="px-4 py-2 bg-night-gold text-white rounded-lg font-medium hover:opacity-90 transition-opacity"
              >
                Start 3-Day Free Trial
              </button>
            </nav>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 py-20 md:py-32 text-center relative">
        {/* Ambient glow */}
        <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-night-gold/10 rounded-full blur-3xl"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-night-gold/5 rounded-full blur-2xl"></div>
        </div>
        <h1 className="font-display text-4xl md:text-6xl font-semibold text-night-gold mb-6">
          A steadier walk with God in the middle of a loud week.
        </h1>
        <p className="text-xl text-night-muted max-w-2xl mx-auto mb-8">
          Selah helps you stay consistent with scripture memory, prayer, and honest reflection—without turning faith into a checklist.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button
            onClick={() => handleTierSelect('trial')}
            className="px-8 py-3 bg-night-gold text-white rounded-lg font-medium hover:opacity-90 transition-opacity text-lg shadow-lg shadow-night-gold/20"
          >
            Start 3-Day Free Trial
          </button>
          <button
            onClick={() => scrollToSection('features')}
            className="px-8 py-3 border border-night-muted/30 text-night-text rounded-lg font-medium hover:bg-night-surface transition-colors text-lg"
          >
            Learn More
          </button>
        </div>
        <p className="text-sm text-night-muted mt-4">100 free credits • No credit card required</p>
      </section>

      {/* Selling Points */}
      <section id="features" className="max-w-6xl mx-auto px-4 py-20 bg-night-surface/30">
        <h2 className="font-display text-3xl font-semibold text-night-gold mb-12 text-center">
          Why a daily guide matters
        </h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
          {sellingPoints.map((point, index) => (
            <div key={index} className="bg-night-surface p-6 rounded-2xl border border-night-muted/20 shadow-sm hover:shadow-md hover:border-night-gold/30 transition-all">
              <point.icon className="text-night-gold mb-4" size={32} />
              <h3 className="font-display text-lg font-semibold mb-2">{point.title}</h3>
              <p className="text-night-muted text-sm leading-relaxed">{point.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Sample Scriptures */}
      <section id="scriptures" className="max-w-6xl mx-auto px-4 py-20">
        <h2 className="font-display text-3xl font-semibold text-night-gold mb-4 text-center">
          Scripture Memory
        </h2>
        <p className="text-night-muted text-center mb-12 max-w-2xl mx-auto">
          Build a treasury of memorized verses with mastery tracking. Selah helps you embed God's Word in your heart.
        </p>
        <div className="grid md:grid-cols-3 gap-6">
          {sampleScriptures.map((scripture, index) => (
            <div key={index} className="bg-night-surface p-6 rounded-2xl border border-night-muted/20">
              <h3 className="font-display text-lg font-semibold text-night-gold mb-2">{scripture.reference}</h3>
              <p className="text-night-muted text-sm mb-4 italic">{scripture.text}</p>
              <div className="inline-block px-3 py-1 bg-night-gold/20 text-night-gold text-xs rounded-full">
                {scripture.theme}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 py-20 bg-night-surface/50">
        <h2 className="font-display text-3xl font-semibold text-night-gold mb-12 text-center">
          How It Works
        </h2>
        <div className="grid md:grid-cols-3 gap-8">
          <div className="text-center">
            <div className="w-16 h-16 bg-night-gold/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl font-display font-semibold text-night-gold">1</span>
            </div>
            <h3 className="font-display text-xl font-semibold mb-2">Sign Up Free</h3>
            <p className="text-night-muted">
              Create your account in seconds. Start with 100 free credits and a 3-day trial of all premium features.
            </p>
          </div>
          <div className="text-center">
            <div className="w-16 h-16 bg-night-gold/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl font-display font-semibold text-night-gold">2</span>
            </div>
            <h3 className="font-display text-xl font-semibold mb-2">Reflect & Grow</h3>
            <p className="text-night-muted">
              Use the AI companion for guidance, log your deeds, track prayers, and memorize scripture daily.
            </p>
          </div>
          <div className="text-center">
            <div className="w-16 h-16 bg-night-gold/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl font-display font-semibold text-night-gold">3</span>
            </div>
            <h3 className="font-display text-xl font-semibold mb-2">Upgrade If Needed</h3>
            <p className="text-night-muted">
              Choose a tier that fits your journey. Starter for daily growth, Pro for deep insight, or Lifetime for value.
            </p>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="max-w-6xl mx-auto px-4 py-20">
        <div className="flex items-center justify-center mb-12">
          <div className="h-px flex-1 bg-night-muted/20"></div>
          <h2 className="font-display text-3xl font-semibold text-night-gold mx-8 text-center">
            Simple, Transparent Pricing
          </h2>
          <div className="h-px flex-1 bg-night-muted/20"></div>
        </div>
        <p className="text-night-muted text-center mb-4 max-w-2xl mx-auto">
          Start free with 100 credits. Upgrade when you're ready for more.
        </p>
        <p className="text-night-muted text-center mb-12 max-w-2xl mx-auto text-sm italic">
          Invest once in tools that help you stay attentive.
        </p>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {Object.values(TIERS).map((tier) => (
            <div
              key={tier.id}
              className={`bg-night-surface p-6 rounded-2xl border ${
                tier.id === intendedTier ? 'border-night-gold shadow-lg shadow-night-gold/10' : 'border-night-muted/20 shadow-sm hover:shadow-md hover:border-night-gold/30 transition-all'
              }`}
            >
              <h3 className="font-display text-lg font-semibold mb-2">{tier.name}</h3>
              <p className="text-night-muted text-xs mb-4">{tier.description}</p>
              <div className="mb-6">
                <span className="text-3xl font-display font-semibold text-night-gold">{tier.price}</span>
                <span className="text-night-muted text-sm">{tier.period}</span>
              </div>
              <ul className="space-y-2 mb-8">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-xs">
                    <Check size={14} className="text-night-gold mt-0.5 flex-shrink-0" />
                    <span className="text-night-muted">{feature}</span>
                  </li>
                ))}
              </ul>
              <button
                onClick={() => handleTierSelect(tier.id)}
                className={`w-full py-3 rounded-lg font-medium text-sm transition-opacity ${
                  tier.id === intendedTier
                    ? 'bg-night-gold text-white hover:opacity-90'
                    : 'border border-night-muted/30 text-night-text hover:bg-night-bg'
                }`}
              >
                {tier.requiresPayment ? 'Get Started' : 'Start Free Trial'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="max-w-3xl mx-auto px-4 py-20 bg-night-surface/50">
        <h2 className="font-display text-3xl font-semibold text-night-gold mb-12 text-center">
          Frequently Asked Questions
        </h2>
        <div className="space-y-4">
          {faqs.map((faq, index) => (
            <div key={index} className="bg-night-surface border border-night-muted/20 rounded-lg overflow-hidden">
              <button
                onClick={() => toggleFaq(index)}
                className="w-full px-6 py-4 flex items-center justify-between text-left"
              >
                <span className="font-medium">{faq.q}</span>
                {openFaq === index ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </button>
              {openFaq === index && (
                <div className="px-6 pb-4 text-night-muted text-sm">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-night-surface border-t border-night-muted/20 py-12">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6 mb-8">
            <div className="font-display text-xl font-semibold text-night-gold">Selah</div>
            <div className="flex gap-6 text-sm">
              <a href="#/terms" className="text-night-muted hover:text-night-text transition-colors">Terms of Service</a>
              <a href="#/privacy" className="text-night-muted hover:text-night-text transition-colors">Privacy Policy</a>
              <button onClick={() => setIsContactModalOpen(true)} className="text-night-muted hover:text-night-text transition-colors">Contact</button>
            </div>
          </div>
          <p className="text-sm text-night-muted text-center">
            © 2024 Selah: Before the Throne. All rights reserved.
          </p>
        </div>
      </footer>

      {/* Auth Modal */}
      {isAuthModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-night-surface rounded-2xl border border-night-muted/20 p-8 max-w-md w-full">
            <div className="flex justify-between items-center mb-6">
              <h2 className="font-display text-xl font-semibold text-night-gold">
                {isSignIn ? 'Sign In' : 'Create Account'}
              </h2>
              <button
                onClick={() => setIsAuthModalOpen(false)}
                className="text-night-muted hover:text-night-text"
              >
                <X size={24} />
              </button>
            </div>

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

            <form onSubmit={authStep === 'account' ? handleAuthSubmit : handleVerifyCode} className="space-y-4">
              {authStep === 'account' && (
                <>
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
                </>
              )}

              {authStep === 'verify' && (
                <>
                  <div className="bg-night-gold/10 border border-night-gold/30 rounded-lg p-4 mb-4">
                    <p className="text-sm text-night-gold mb-2">
                      <strong>Verification Code</strong>
                    </p>
                    <p className="text-xs text-night-muted">
                      Enter the 6-digit code sent to <span className="text-night-text">{email}</span>
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-night-muted mb-2">
                      Verification Code
                    </label>
                    <input
                      type="text"
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value.toUpperCase())}
                      placeholder="------"
                      maxLength={6}
                      className="w-full p-3 bg-night-bg border border-night-muted/20 rounded-lg text-night-text text-center text-2xl tracking-widest uppercase"
                      required
                    />
                  </div>
                  {!isSignIn && (
                    <>
                      <div className="mt-4">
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
                      <div className="mt-4">
                        <label className="block text-sm font-medium text-night-muted mb-2">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your name"
                          className="w-full p-3 bg-night-bg border border-night-muted/20 rounded-lg text-night-text"
                        />
                      </div>
                    </>
                  )}
                  <div className="flex justify-between items-center mt-4">
                    <button
                      type="button"
                      onClick={() => setAuthStep('account')}
                      className="text-sm text-night-muted hover:text-night-text underline"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setLoading(true)
                        try {
                          const response = await fetch(`${import.meta.env.VITE_API_URL}/auth/send-verification`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ email, type: 'signup' }),
                          })
                          const data = await response.json()
                          if (response.ok) {
                            setMessage({ type: 'success', text: 'New code sent!' })
                          } else {
                            setMessage({ type: 'error', text: data.error || 'Failed to resend code' })
                          }
                        } catch (error: any) {
                          setMessage({ type: 'error', text: error.message || 'Failed to resend code' })
                        } finally {
                          setLoading(false)
                        }
                      }}
                      disabled={loading}
                      className="text-sm text-night-gold hover:text-night-gold/80 underline disabled:opacity-50"
                    >
                      Resend Code
                    </button>
                  </div>
                </>
              )}

              {message && (
                <div className={`p-3 rounded-lg text-sm ${
                  message.type === 'success' ? 'bg-green-500/20 text-green-400' : 
                  message.type === 'info' ? 'bg-blue-500/20 text-blue-400' :
                  'bg-red-500/20 text-red-400'
                }`}>
                  {message.text}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-night-gold text-white rounded-lg font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Processing...' : authStep === 'account' ? (isSignIn ? 'Sign In' : 'Send Verification Code') : (isSignIn ? 'Verify & Sign In' : 'Verify & Create Account')}
              </button>
            </form>

              <div className="mt-4 text-xs text-night-muted text-center space-y-2">
                <p>New accounts receive 100 free credits and a 3-day trial of all features.</p>
                <p>By signing up, you agree to our <a href="#/terms" className="text-night-gold hover:underline">Terms of Service</a> and <a href="#/privacy" className="text-night-gold hover:underline">Privacy Policy</a>.</p>
              </div>
          </div>
        </div>
      )}

      {/* Contact Modal */}
      <ContactModal isOpen={isContactModalOpen} onClose={() => setIsContactModalOpen(false)} theme="night" />
    </div>
  )
}

export default Landing
