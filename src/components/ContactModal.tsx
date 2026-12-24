import React, { useState } from 'react'
import { X, Send, Loader2, Check } from 'lucide-react'
import { useToast } from '../context/ToastContext'

interface ContactModalProps {
  isOpen: boolean
  onClose: () => void
  theme: 'night' | 'day'
}

const ContactModal: React.FC<ContactModalProps> = ({ isOpen, onClose, theme }) => {
  const { showToast } = useToast()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const textColor = theme === 'night' ? 'text-night-text' : 'text-day-ink'
  const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'
  const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
  const inputBg = theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const accessKey = import.meta.env.VITE_WEB3FORMS_ACCESS_KEY
      
      if (!accessKey) {
        showToast('error', 'Contact form is not configured. Please check environment variables.')
        setLoading(false)
        return
      }

      const formData = new FormData()
      formData.append('name', name)
      formData.append('email', email)
      formData.append('message', message)
      formData.append('subject', 'Selah Contact Form')
      formData.append('access_key', accessKey)

      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: formData,
        headers: {
          'Accept': 'application/json',
        },
      })

      const data = await response.json()

      if (response.ok) {
        setSuccess(true)
        showToast('success', 'Message sent successfully!')
        setTimeout(() => {
          onClose()
          // Reset form after close
          setTimeout(() => {
            setName('')
            setEmail('')
            setMessage('')
            setSuccess(false)
          }, 300)
        }, 2000)
      } else {
        throw new Error(data.message || 'Failed to send message')
      }
    } catch (error: any) {
      console.error('Contact form error:', error)
      showToast('error', error.message || 'Failed to send message. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className={`${bgColor} rounded-2xl border ${borderColor} p-8 max-w-md w-full`}>
        <div className="flex justify-between items-center mb-6">
          <h2 className="font-display text-xl font-semibold">Contact Us</h2>
          <button
            onClick={onClose}
            className={`text-${mutedColor} hover:text-${textColor}`}
          >
            <X size={24} />
          </button>
        </div>

        {success ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Check size={32} className="text-green-500" />
            </div>
            <h3 className="font-display text-lg font-semibold mb-2">Message Sent!</h3>
            <p className={`text-sm ${mutedColor}`}>
              Thank you for reaching out. We'll get back to you soon.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className={`block text-sm font-medium ${mutedColor} mb-2`}>
                Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className={`w-full p-3 ${inputBg} border ${borderColor} rounded-lg ${textColor}`}
                required
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${mutedColor} mb-2`}>
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={`w-full p-3 ${inputBg} border ${borderColor} rounded-lg ${textColor}`}
                required
              />
            </div>
            <div>
              <label className={`block text-sm font-medium ${mutedColor} mb-2`}>
                Message
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="How can we help you?"
                rows={4}
                className={`w-full p-3 ${inputBg} border ${borderColor} rounded-lg ${textColor} resize-none`}
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-night-gold text-white rounded-lg font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send size={20} />
                  Send Message
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

export default ContactModal
