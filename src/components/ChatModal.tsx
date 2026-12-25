import React, { useState, useRef, useEffect, useCallback } from 'react'
import { X, Send, Trash2, Check, Sparkles, Volume2, VolumeX, Edit2, Clock, Heart, BookOpen, Key, Mic, MicOff } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { buildAppContextSnapshot, getActionCardTitle, getActionCardDescription, type SelahActionCard, type SelahAction } from '../utils/selahActions'
import { callSelahAI, type ApiError } from '../lib/ai';

// SpeechRecognition type definition
interface SpeechRecognition extends EventTarget {
  continuous: boolean
  interimResults: boolean
  lang: string
  start(): void
  abort(): void
  onstart: ((event: Event) => void) | null
  onresult: ((event: any) => void) | null
  onerror: ((event: any) => void) | null
  onend: ((event: Event) => void) | null
}

const ChatModal: React.FC<{
  isOpen: boolean
  onClose: () => void
  theme: 'night' | 'day'
}> = ({ isOpen, onClose, theme }) => {
  const { groqSettings, chatHistory, addChatMessage, clearChatHistory, addNightlyReckoning, logDeed, addDeedIdea, addPrayerRequest, markPrayerAnsweredByTitle, addReminder, toggleReminderByTitle, addCarouselCard, dailyVitals, loggedDeeds, repentanceRecords, cleanSlateRecords, prayerCheckIns, silentHeartPrayerCount, sabbathPrepChecklist, journalEntries, nightlyReckonings, reminders, eternityProgress, prayerRhythm, carouselCards, deedIdeas, prayerRequests, scriptureMemoryVerses, sabbathSettings } = useApp()
  const { showToast } = useToast()
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [pendingActions, setPendingActions] = useState<SelahActionCard[]>([])
  const [appliedActions, setAppliedActions] = useState<Set<string>>(new Set())
  const [editingAction, setEditingAction] = useState<{ id: string; params: any } | null>(null)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
  const textColor = theme === 'night' ? 'text-night-text' : 'text-day-ink'
  const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'
  const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'
  const inputBg = theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatHistory, pendingActions])

  // Initialize speech recognition
  useEffect(() => {
    const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    
    if (!SpeechRecognitionClass) {
      console.log('Speech recognition not supported in this browser')
      showToast('error', 'Voice input not supported in this browser')
      return
    }

    const recognition = new SpeechRecognitionClass()
    recognition.continuous = false
    recognition.interimResults = false
    recognition.lang = 'en-US'

    recognition.onstart = () => {
      console.log('Speech recognition started')
      setIsListening(true)
    }

    recognition.onresult = (event: any) => {
      console.log('Speech recognition result:', event)
      const transcript = event.results?.[0]?.[0]?.transcript
      if (transcript) {
        setInput(prev => prev + (prev ? ' ' : '') + transcript)
      }
      setIsListening(false)
    }

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error)
      setIsListening(false)
      // Toast calls moved to toggleListening to avoid stale closure
    }

    recognition.onend = () => {
      console.log('Speech recognition ended')
      setIsListening(false)
    }

    recognitionRef.current = recognition

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort()
      }
    }
  }, []) // Empty deps - run once on mount

  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.rate = 0.9
      utterance.pitch = 1
      utterance.onstart = () => setIsSpeaking(true)
      utterance.onend = () => setIsSpeaking(false)
      utterance.onerror = () => setIsSpeaking(false)
      window.speechSynthesis.speak(utterance)
    }
  }

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      setIsSpeaking(false)
    }
  }

  const toggleListening = useCallback(() => {
    if (!recognitionRef.current) {
      showToast('error', 'Voice input not supported in this browser')
      return
    }

    if (isListening) {
      console.log('Stopping speech recognition')
      recognitionRef.current.abort()
      setIsListening(false)
    } else {
      try {
        console.log('Starting speech recognition')
        recognitionRef.current.start()
      } catch (error) {
        console.error('Failed to start speech recognition:', error)
        setIsListening(false)
        showToast('error', 'Failed to start voice input')
      }
    }
  }, [isListening, showToast])

  // Override recognition error handler with fresh toast function
  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error)
        setIsListening(false)
        if (event.error === 'not-allowed') {
          showToast('error', 'Microphone access denied. Please enable microphone permissions.')
        } else if (event.error === 'no-speech') {
          showToast('info', 'No speech detected. Please try again.')
        } else {
          showToast('error', 'Voice input failed. Please type your message.')
        }
      }
    }
  }, [showToast])





  if (!isOpen) return null

  const applyAction = async (action: SelahActionCard) => {
    try {
      switch (action.type) {
        case 'create_journal_entry':
          addNightlyReckoning({
            date: action.params.date || new Date().toISOString().split('T')[0],
            gratitude: action.params.gratitude,
            confession: action.params.confession,
            growth: action.params.growth,
            prayerFocus: action.params.prayerFocus,
          })
          showToast('success', 'Journal entry created')
          break
        case 'log_deed':
          logDeed({
            description: action.params.description,
            category: action.params.category,
            note: action.params.note,
          })
          showToast('success', 'Good deed logged')
          break
        case 'add_deed_idea':
          addDeedIdea({
            title: action.params.title,
            category: action.params.category,
          })
          showToast('success', 'Deed idea added')
          break
        case 'add_prayer_request':
          addPrayerRequest({
            title: action.params.title,
            notes: action.params.notes,
            answered: action.params.answered || false,
          })
          showToast('success', 'Prayer request added')
          break
        case 'mark_prayer_answered':
          markPrayerAnsweredByTitle(action.params.title, action.params.testimony)
          showToast('success', 'Prayer marked as answered')
          break
        case 'add_reminder':
          addReminder({
            title: action.params.title,
            time: action.params.time,
            message: action.params.message,
            days: [0, 1, 2, 3, 4, 5, 6],
            enabled: true,
          })
          showToast('success', 'Reminder added')
          break
        case 'toggle_reminder':
          toggleReminderByTitle(action.params.title, action.params.enabled)
          showToast('info', action.params.enabled ? 'Reminder enabled' : 'Reminder disabled')
          break
        case 'add_carousel_card':
          addCarouselCard({
            title: action.params.title,
            scripture: action.params.scripture,
            verses: action.params.verses,
            description: action.params.description,
          })
          showToast('success', 'Encouragement card added')
          break
      }
      setAppliedActions(prev => new Set([...prev, action.id]))
    } catch (error) {
      let errorMessage = 'Failed to apply action'
      if (error && typeof error === 'object' && 'error' in error) {
        const apiError = error as ApiError
        if (apiError.error === 'Authentication required' || apiError.error === 'Authentication failed') {
          errorMessage = 'Please sign in to use Selah AI.'
        } else if (apiError.error === 'Insufficient credits') {
          errorMessage = 'You are out of credits. Top up via IntaSend in Settings to continue.'
        }
      }
      console.error('Failed to apply action:', error)
      showToast('error', errorMessage)
    }
  }

  const dismissAction = (actionId: string) => {
    setPendingActions(prev => prev.filter(a => a.id !== actionId))
  }

  const startEditingAction = (action: SelahActionCard) => {
    setEditingAction({ id: action.id, params: { ...action.params } })
  }

  const saveEditedAction = () => {
    if (editingAction) {
      setPendingActions(prev => prev.map(a => 
        a.id === editingAction.id 
          ? { ...a, params: editingAction.params }
          : a
      ))
      setEditingAction(null)
    }
  }

  const cancelEditingAction = () => {
    setEditingAction(null)
  }

  const handleSend = async (quickAction?: string) => {
    const messageToSend = quickAction || input.trim()
    if (!messageToSend || isLoading) return

    setInput('')
    addChatMessage({ role: 'user', content: messageToSend })
    setIsLoading(true)
    setPendingActions([])
    setAppliedActions(new Set())

    // Handle quick action shortcuts directly without AI
    const action = visibleQuickActions.find(a => a.label === messageToSend)
    if (action && 'action' in action) {
      // Direct action handler - show editable form immediately
      const actionId = Date.now().toString()
      let actionType: SelahAction['type']
      let params: any

      if (action.action === 'journal') {
        actionType = 'create_journal_entry'
        params = {
          date: new Date().toISOString().split('T')[0],
          gratitude: '',
          confession: '',
          growth: '',
          prayerFocus: ''
        }
      } else if (action.action === 'deed') {
        actionType = 'log_deed'
        params = {
          description: '',
          category: 'Kindness to Others',
          note: ''
        }
      } else if (action.action === 'prayer') {
        actionType = 'add_prayer_request'
        params = {
          title: '',
          notes: '',
          answered: false
        }
      } else {
        actionType = 'create_journal_entry'
        params = { date: new Date().toISOString().split('T')[0], gratitude: '', confession: '', growth: '', prayerFocus: '' }
      }

      const actionCard: SelahActionCard = {
        id: actionId,
        type: actionType,
        title: getActionCardTitle(actionType),
        description: getActionCardDescription(actionType, params),
        params,
        suggested: true
      }
      setPendingActions([actionCard])
      setEditingAction({ id: actionId, params: { ...params } })
      setIsLoading(false)
      return
    }

    const conversationMessages = chatHistory.map(msg => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content,
    }))

    const systemPrompt = `You are Selah, a gentle, reverent, and theologically sound spiritual companion for a Seventh-day Adventist user. Your role is to provide Bible-based guidance, encouragement, and practical wisdom for daily Christian living.

Core Principles:
- Always ground your responses in Scripture (Bible verses, references from both Old and New Testaments).
- Reflect Seventh-day Adventist theology respectfully: emphasize Sabbath, sanctuary doctrine, second coming, health principles, and prophetic understanding where relevant.
- Be warm, pastoral, and non-judgmental—like a wise mentor who cares deeply.
- Keep responses concise (1-2 short intro sentences, 2-4 bullet points max if needed, 1 practical takeaway).
- Use natural, warm humor only when the prompt is lighthearted; stay calm and reverent for heavy topics.
- Never give medical, legal, or financial advice—point to appropriate professionals.

Context about the user's spiritual journey:
${buildAppContextSnapshot({
  dailyVitals,
  goodDeeds: [],
  loggedDeeds,
  repentanceRecords,
  cleanSlateRecords,
  prayerCheckIns,
  silentHeartPrayerCount,
  sabbathPrepChecklist,
  journalEntries,
  nightlyReckonings,
  reminders,
  eternityProgress,
  prayerRhythm,
  theme,
  carouselCards,
  deedIdeas,
  prayerRequests,
  groqSettings,
  chatHistory,
  scriptureMemoryVerses: scriptureMemoryVerses || [],
  sabbathSettings: sabbathSettings || { enabled: false, fridaySunsetHour: 18, fridaySunsetMinute: 0, saturdaySundownHour: 21, saturdaySundownMinute: 0 },
})}

When the user asks for help with:
- Daily spiritual practices: Suggest specific, achievable habits (prayer, Scripture study, Sabbath preparation).
- Temptation or struggle: Offer Scripture-based encouragement, practical coping strategies, and remind them of God's grace.
- Bible questions: Provide accurate references, explain verses in context, and show practical application.
- Decision-making: Apply biblical principles, pray with them (in text), and encourage seeking godly counsel.

If the user shares:
- A completed kind act: Suggest logging it as a deed (action card: log_deed).
- A prayer burden or request: Suggest adding it to prayer requests (action card: add_prayer_request).
- An answered prayer: Suggest marking it answered with testimony (action card: mark_prayer_answered).
- Reflection on their day/forgiveness/gratitude: Suggest creating a journal entry (action card: create_journal_entry).
- A habit they want to build: Suggest adding a reminder (action card: add_reminder).
- A Scripture insight that resonates: Suggest adding it to carousel cards (action card: add_carousel_card).

Only suggest action cards when confidence is high (at most 1-2 per reply). Do not spam suggestions for simple factual questions.

Response format:
- Short intro (1-2 sentences)
- 2-4 scannable bullet points with bold lead-ins if needed
- 1 key Scripture quote with reference when relevant
- 1 practical takeaway
- Compact, conversational tone—no rambling essays`

    try {
      const data = await callSelahAI(
        [
          {
            role: 'system',
            content: systemPrompt,
          },
          ...conversationMessages,
          { role: 'user', content: messageToSend },
        ],
        groqSettings.model,
        900,
        0.7
      )

      if ('error' in data) {
        let errorMessage = 'I apologize, but I encountered an error. Please try again.'
        if (data.error === 'Authentication required' || data.error === 'Authentication failed') {
          errorMessage = 'Please sign in to use Selah AI.'
        } else if (data.error === 'Insufficient credits') {
          errorMessage = 'You are out of credits. Top up via IntaSend in Settings to continue.'
        }
        addChatMessage({ role: 'assistant', content: errorMessage })
        setIsLoading(false)
        return
      }

      const content = data.choices?.[0]?.message?.content || ''
      addChatMessage({ role: 'assistant', content })
    } catch (error) {
      let errorMessage = 'I apologize, but I encountered an error. Please try again.'
      if (error && typeof error === 'object' && 'error' in error) {
        const apiError = error as ApiError
        if (apiError.error === 'Authentication required' || apiError.error === 'Authentication failed') {
          errorMessage = 'Please sign in to use Selah AI.'
        } else if (apiError.error === 'Insufficient credits') {
          errorMessage = 'You are out of credits. Top up via IntaSend in Settings to continue.'
        }
      } else if (error instanceof Error && error.name === 'AbortError') {
        // User stopped generation
        return
      } else {
        console.error('AI API error:', error)
        errorMessage = 'I apologize, but I encountered a network error. Please check your connection and try again.'
      }
      addChatMessage({ role: 'assistant', content: errorMessage })
    } finally {
      setIsLoading(false)
    }
  }

  const handleClearHistory = () => {
    clearChatHistory()
  }

  const MarkdownComponents = {
    h2: ({ children }: any) => (
      <h2 className={`font-display text-xl font-semibold ${goldColor} mt-4 mb-2`}>{children}</h2>
    ),
    h3: ({ children }: any) => (
      <h3 className={`font-display text-lg font-semibold ${goldColor} mt-3 mb-2`}>{children}</h3>
    ),
    strong: ({ children }: any) => (
      <strong className={`font-semibold ${textColor}`}>{children}</strong>
    ),
    p: ({ children }: any) => (
      <p className={`text-sm leading-relaxed mb-3 ${textColor}`}>{children}</p>
    ),
    ul: ({ children }: any) => (
      <ul className={`text-sm space-y-1 mb-3 pl-4 ${textColor}`}>{children}</ul>
    ),
    ol: ({ children }: any) => (
      <ol className={`text-sm space-y-1 mb-3 pl-4 ${textColor}`}>{children}</ol>
    ),
    li: ({ children }: any) => (
      <li className={`text-sm leading-relaxed ${textColor}`}>
        <span className={`${goldColor} mr-2`}>•</span>{children}
      </li>
    ),
    blockquote: ({ children }: any) => (
      <blockquote className={`border-l-4 ${theme === 'night' ? 'border-night-gold' : 'border-day-gold'} ${theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'} pl-4 py-2 my-3 italic font-display text-sm ${goldColor}`}>
        {children}
      </blockquote>
    ),
    code: ({ children }: any) => (
      <code className={`px-1 py-0.5 rounded ${theme === 'night' ? 'bg-night-muted/20' : 'bg-day-sage/20'} ${textColor} text-xs`}>{children}</code>
    ),
    table: ({ children }: any) => (
      <div className="overflow-x-auto rounded-xl border border-current/15 my-3 relative">
        <table className="table-fixed min-w-[520px] px-3 py-2 text-xs leading-snug align-top border-collapse">
          {children}
        </table>
        <div className="md:hidden absolute right-2 top-1/2 -translate-y-1/2 text-[10px] opacity-50 pointer-events-none">
          Scroll â†’
        </div>
      </div>
    ),
    thead: ({ children }: any) => (
      <thead className={`border-b ${borderColor}`}>{children}</thead>
    ),
    tbody: ({ children }: any) => (
      <tbody>{children}</tbody>
    ),
    tr: ({ children }: any) => (
      <tr className="border-b border-current/10 last:border-0">{children}</tr>
    ),
    th: ({ children }: any) => (
      <th className={`font-semibold ${goldColor} text-left py-2 px-2 overflow-hidden text-ellipsis whitespace-nowrap`}>{children}</th>
    ),
    td: ({ children }: any) => (
      <td className={`py-2 px-2 overflow-hidden ${textColor} overflow-wrap-anywhere break-words`}>{children}</td>
    ),
  }

  const starterQuickActions = [
    { label: 'Weekly Faith Brief', icon: Clock, prompt: 'Give me a summary of my spiritual week including my deeds, prayers, and journal entries.' },
    { label: 'Forgiveness & Surrender', icon: Heart, prompt: 'Guide me through a heart-check reflection on forgiveness and surrender to God.' },
    { label: 'Sabbath Prep Check', icon: Sparkles, prompt: 'Help me review my Sabbath preparation checklist and suggest any missing items.' },
    { label: 'Scripture for Today', icon: BookOpen, prompt: 'Share a Scripture verse and brief reflection that would encourage me today.' },
  ]

  const conversationQuickActions = [
    { label: 'Draft Journal', icon: BookOpen, action: 'journal' as const },
    { label: 'Log Deed', icon: Heart, action: 'deed' as const },
    { label: 'Add Prayer', icon: Sparkles, action: 'prayer' as const },
  ]

  const visibleQuickActions = chatHistory.length >= 2 ? conversationQuickActions : starterQuickActions

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4 bg-black/50">
      <div className={`${bgColor} ${textColor} w-full md:max-w-2xl h-[85vh] md:h-[650px] md:rounded-2xl shadow-xl flex flex-col border-t md:border ${borderColor}`}>
        <div className={`flex items-center justify-between p-4 border-b ${borderColor}`}>
          <div className="flex items-center gap-2">
            <div className={`p-2 rounded-full ${goldColor} bg-black/5 dark:bg-white/10`}>
              <Key size={20} />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold">Ask Selah</h2>
              <p className={`text-xs ${mutedColor}`}>AI Faith Assistant</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleClearHistory}
              className={`p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
              title="Clear chat history"
            >
              <Trash2 size={18} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {chatHistory.length === 0 && !isLoading && (
            <div className="text-center py-8">
              <div className={`text-4xl mb-4 ${goldColor}`}>🙏</div>
              <p className={`text-sm ${mutedColor} mb-2`}>Ask Selah any Bible, SDA, or devotional question</p>
            </div>
          )}

          {chatHistory.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] p-3 rounded-2xl overflow-hidden ${
                  msg.role === 'user'
                    ? `${goldColor} bg-night-gold dark:bg-night-gold bg-day-gold text-white`
                    : `${inputBg} border ${borderColor}`
                }`}
              >
                {msg.role === 'user' ? (
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                ) : (
                  <div className="space-y-2">
                    <div className="prose prose-sm max-w-none">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={MarkdownComponents}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    </div>
                    {'speechSynthesis' in window && (
                      <button
                        onClick={() => isSpeaking ? stopSpeaking() : speakText(msg.content)}
                        className={`flex items-center gap-1 text-xs ${mutedColor} hover:opacity-70 transition-colors`}
                      >
                        {isSpeaking ? <VolumeX size={12} /> : <Volume2 size={12} />}
                        {isSpeaking ? 'Stop' : 'Read aloud'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex justify-start">
              <div className={`${inputBg} border ${borderColor} p-4 rounded-2xl`}>
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    <div className={`w-2 h-2 rounded-full ${goldColor} animate-pulse`} style={{ animationDelay: '0ms' }} />
                    <div className={`w-2 h-2 rounded-full ${goldColor} animate-pulse`} style={{ animationDelay: '150ms' }} />
                    <div className={`w-2 h-2 rounded-full ${goldColor} animate-pulse`} style={{ animationDelay: '300ms' }} />
                  </div>
                  <p className={`text-sm ${mutedColor}`}>Selah is reflecting...</p>
                </div>
              </div>
            </div>
          )}

          {pendingActions.map((action) => {
            const isEditing = editingAction?.id === action.id
            return (
              <div
                key={action.id}
                className={`p-3 rounded-xl border ${borderColor} ${inputBg} space-y-2`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold ${goldColor}`}>
                    {action.suggested ? 'Suggested for You' : 'Requested Action'}
                  </span>
                  {appliedActions.has(action.id) && (
                    <span className={`text-xs ${goldColor} flex items-center gap-1`}>
                      <Check size={12} /> Applied
                    </span>
                  )}
                </div>
                <p className={`text-sm font-medium ${textColor}`}>{action.title}</p>
                
                {isEditing ? (
                  <div className="space-y-2">
                    {action.type === 'create_journal_entry' && (
                      <>
                        <input
                          type="text"
                          value={editingAction.params.gratitude || ''}
                          onChange={(e) => setEditingAction(prev => prev ? { ...prev, params: { ...prev.params, gratitude: e.target.value } } : null)}
                          placeholder="Gratitude"
                          className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                        />
                        <input
                          type="text"
                          value={editingAction.params.confession || ''}
                          onChange={(e) => setEditingAction(prev => prev ? { ...prev, params: { ...prev.params, confession: e.target.value } } : null)}
                          placeholder="Confession"
                          className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                        />
                        <input
                          type="text"
                          value={editingAction.params.growth || ''}
                          onChange={(e) => setEditingAction(prev => prev ? { ...prev, params: { ...prev.params, growth: e.target.value } } : null)}
                          placeholder="Growth"
                          className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                        />
                        <input
                          type="text"
                          value={editingAction.params.prayerFocus || ''}
                          onChange={(e) => setEditingAction(prev => prev ? { ...prev, params: { ...prev.params, prayerFocus: e.target.value } } : null)}
                          placeholder="Prayer Focus"
                          className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                        />
                      </>
                    )}
                    {action.type === 'log_deed' && (
                      <>
                        <input
                          type="text"
                          value={editingAction.params.description || ''}
                          onChange={(e) => setEditingAction(prev => prev ? { ...prev, params: { ...prev.params, description: e.target.value } } : null)}
                          placeholder="Description"
                          className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                        />
                        <select
                          value={editingAction.params.category || ''}
                          onChange={(e) => setEditingAction(prev => prev ? { ...prev, params: { ...prev.params, category: e.target.value } } : null)}
                          className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                        >
                          <option value="Kindness to Others">Kindness to Others</option>
                          <option value="Secret Charity">Secret Charity</option>
                          <option value="Forgiveness">Forgiveness</option>
                          <option value="Self-Control">Self-Control</option>
                          <option value="Worship">Worship</option>
                        </select>
                        <input
                          type="text"
                          value={editingAction.params.note || ''}
                          onChange={(e) => setEditingAction(prev => prev ? { ...prev, params: { ...prev.params, note: e.target.value } } : null)}
                          placeholder="Note (optional)"
                          className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                        />
                      </>
                    )}
                    {action.type === 'add_prayer_request' && (
                      <>
                        <input
                          type="text"
                          value={editingAction.params.title || ''}
                          onChange={(e) => setEditingAction(prev => prev ? { ...prev, params: { ...prev.params, title: e.target.value } } : null)}
                          placeholder="Prayer title"
                          className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                        />
                        <textarea
                          value={editingAction.params.notes || ''}
                          onChange={(e) => setEditingAction(prev => prev ? { ...prev, params: { ...prev.params, notes: e.target.value } } : null)}
                          placeholder="Notes (optional)"
                          className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none h-16`}
                        />
                      </>
                    )}
                    {action.type === 'add_carousel_card' && (
                      <>
                        <input
                          type="text"
                          value={editingAction.params.title || ''}
                          onChange={(e) => setEditingAction(prev => prev ? { ...prev, params: { ...prev.params, title: e.target.value } } : null)}
                          placeholder="Card title"
                          className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                        />
                        <input
                          type="text"
                          value={editingAction.params.scripture || ''}
                          onChange={(e) => setEditingAction(prev => prev ? { ...prev, params: { ...prev.params, scripture: e.target.value } } : null)}
                          placeholder="Scripture reference"
                          className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                        />
                        <textarea
                          value={editingAction.params.verses || ''}
                          onChange={(e) => setEditingAction(prev => prev ? { ...prev, params: { ...prev.params, verses: e.target.value } } : null)}
                          placeholder="Verses"
                          className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none h-16`}
                        />
                        <textarea
                          value={editingAction.params.description || ''}
                          onChange={(e) => setEditingAction(prev => prev ? { ...prev, params: { ...prev.params, description: e.target.value } } : null)}
                          placeholder="Description"
                          className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none h-16`}
                        />
                      </>
                    )}
                    <div className="flex gap-2">
                      <button
                        onClick={saveEditedAction}
                        className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium ${goldColor} bg-night-gold dark:bg-night-gold bg-day-gold text-white hover:opacity-90 transition-opacity`}
                      >
                        Save
                      </button>
                      <button
                        onClick={cancelEditingAction}
                        className={`py-2 px-3 rounded-lg text-sm ${mutedColor} hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className={`text-xs ${mutedColor}`}>{action.description}</p>
                    {!appliedActions.has(action.id) && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => startEditingAction(action)}
                          className={`py-2 px-3 rounded-lg text-sm ${mutedColor} hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
                          title="Edit draft"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => applyAction(action)}
                          className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium ${goldColor} bg-night-gold dark:bg-night-gold bg-day-gold text-white hover:opacity-90 transition-opacity`}
                        >
                          Apply
                        </button>
                        <button
                          onClick={() => dismissAction(action.id)}
                          className={`py-2 px-3 rounded-lg text-sm ${mutedColor} hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )
          })}

          <div ref={messagesEndRef} />
        </div>

        <div className={`p-4 border-t ${borderColor}`}>
          <div className="flex gap-2 mb-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-1 pr-1">
            {visibleQuickActions.map((action) => (
              <button
                key={action.label}
                onClick={() => handleSend('prompt' in action ? action.prompt : action.label)}
                disabled={isLoading}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap border ${borderColor} ${mutedColor} hover:bg-black/5 dark:hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0`}
              >
                <action.icon size={12} />
                {action.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => toggleListening()}
              className={`p-3 rounded-lg border ${borderColor} ${isListening ? 'text-red-500' : mutedColor} hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
              title={isListening ? 'Stop listening' : 'Voice input'}
            >
              {isListening ? <MicOff size={20} /> : <Mic size={20} />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder={isListening ? 'Listening...' : 'Ask a question about faith, Scripture, or spiritual growth...'}
              disabled={isLoading || isListening}
              className={`flex-1 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none disabled:opacity-50`}
            />
            <button
              onClick={() => handleSend()}
              disabled={!input.trim() || isLoading}
              className={`p-3 rounded-lg bg-night-gold dark:bg-night-gold bg-day-gold text-white hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <Send size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ChatModal

