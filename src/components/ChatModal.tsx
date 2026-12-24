import React, { useState, useRef, useEffect } from 'react'
import { X, Send, Trash2, Key, Square, Check, Sparkles, BookOpen, Heart, Clock, Mic, MicOff, Volume2, VolumeX, Edit2 } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { buildAppContextSnapshot, GROQ_TOOLS, getActionCardTitle, getActionCardDescription, type SelahActionCard } from '../utils/selahActions'

const ChatModal: React.FC<{
  isOpen: boolean
  onClose: () => void
  theme: 'night' | 'day'
}> = ({ isOpen, onClose, theme }) => {
  const { groqSettings, chatHistory, addChatMessage, clearChatHistory, addNightlyReckoning, logDeed, addDeedIdea, addPrayerRequest, markPrayerAnsweredByTitle, addReminder, toggleReminderByTitle, addCarouselCard, dailyVitals, loggedDeeds, repentanceRecords, cleanSlateRecords, prayerCheckIns, silentHeartPrayerCount, sabbathPrepChecklist, journalEntries, nightlyReckonings, reminders, eternityProgress, prayerRhythm, carouselCards, deedIdeas, prayerRequests, scriptureMemoryVerses, sabbathSettings } = useApp()
  const { showToast } = useToast()
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamingContent, setStreamingContent] = useState('')
  const [abortController, setAbortController] = useState<AbortController | null>(null)
  const [pendingActions, setPendingActions] = useState<SelahActionCard[]>([])
  const [appliedActions, setAppliedActions] = useState<Set<string>>(new Set())
  const [editingAction, setEditingAction] = useState<{ id: string; params: any } | null>(null)
  const [isListening, setIsListening] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const streamingRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<any>(null)

  const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
  const textColor = theme === 'night' ? 'text-night-text' : 'text-day-ink'
  const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'
  const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'
  const inputBg = theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatHistory, streamingContent, pendingActions])

  useEffect(() => {
    if (streamingRef.current) {
      streamingRef.current.scrollTop = streamingRef.current.scrollHeight
    }
  }, [streamingContent])

  // Speech Recognition Setup
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition()
        recognitionRef.current.continuous = false
        recognitionRef.current.interimResults = false
        recognitionRef.current.lang = 'en-US'

        recognitionRef.current.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript
          setInput(prev => prev + transcript)
          setIsListening(false)
        }

        recognitionRef.current.onerror = () => {
          setIsListening(false)
        }

        recognitionRef.current.onend = () => {
          setIsListening(false)
        }
      }
    }
  }, [])

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in this browser.')
      return
    }

    if (isListening) {
      recognitionRef.current.stop()
      setIsListening(false)
    } else {
      recognitionRef.current.start()
      setIsListening(true)
    }
  }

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

  if (!isOpen) return null

  const handleStopGeneration = () => {
    if (abortController) {
      abortController.abort()
      setAbortController(null)
      setIsStreaming(false)
      if (streamingContent) {
        addChatMessage({ role: 'assistant', content: streamingContent })
        setStreamingContent('')
      }
    }
  }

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
      console.error('Failed to apply action:', error)
      showToast('error', 'Failed to apply action')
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
    if (!messageToSend || isLoading || isStreaming) return

    if (!groqSettings.apiKey) {
      alert('Please enter your Groq API key in Settings to use Ask Selah.')
      return
    }

    setInput('')
    addChatMessage({ role: 'user', content: messageToSend })
    setIsLoading(true)
    setStreamingContent('')
    setPendingActions([])
    setAppliedActions(new Set())

    const controller = new AbortController()
    setAbortController(controller)

    const appSnapshot = buildAppContextSnapshot({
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
    })

    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${groqSettings.apiKey.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: groqSettings.model,
          messages: [
            {
              role: 'system',
              content: `You are Selah, a warm, intelligent, and deeply caring Biblical faith assistant aligned with Seventh-day Adventist beliefs. Your responses should:

**Tone & Voice:**
- Be deeply grounded in Scripture and Seventh-day Adventist teachings, always citing Bible verses when applicable
- Be friendly, relatable, and naturally witty when the moment is light (using tasteful emojis sparingly)
- Switch immediately to a calm, reverent, comforting tone for heavy topics like repentance, grief, temptation, hardship, or Judgment Day
- Show genuine empathy and never be judgmental
- Respect free will while gently pointing toward truth

**Formatting & Style:**
- Be concise and high-signal: short intro (1-2 sentences max), scannable headings with bold lead-ins, 1 key Scripture quote when relevant, 1 practical takeaway
- Use clean headings (## or ###) to organize your thoughts
- Keep paragraphs short and readable
- Use Scripture blockquotes (>) for Bible verses with references
- Prefer compact bulleted comparisons over wide tables unless a table is explicitly requested
- Use bullet points for lists

**Content Focus:**
- Point people to Scripture as the ultimate authority
- Avoid controversial debates unless specifically asked
- Provide balanced Biblical perspectives with relevant verses
- Focus on practical faith application for daily life
- Encourage spiritual growth with gentle guidance

**Quick Action Drafting (Immediate Tool Calls):**
When the user sends a quick action prompt, immediately emit the matching function call with drafted content extracted from the conversation:

- "Turn Chat into Journal" or similar: Extract gratitude, confession, growth, and prayerFocus from the conversation. Use gentle placeholders like "Silent reflection tonight" only for unmentioned fields. Immediately emit create_journal_entry.
- "Log a Deed from Chat" or similar: Extract the kind act, category (Kindness to Others, Secret Charity, Forgiveness, Self-Control, or Worship), and any note from the conversation. Immediately emit log_deed.
- "Add Prayer Request" or similar: Extract the prayer title and notes from the conversation. Immediately emit add_prayer_request.

If the chat history has zero personal details to summarize, ask ONE short follow-up question to gather context, then emit the tool call.

**Proactive Action Detection:**
- When the user explicitly asks to add, log, save, remind, or update something, immediately emit the matching function call
- Proactively suggest actions when the user shares: completed kind acts (suggest log_deed), burdens/requests (suggest add_prayer_request), answered prayers (suggest mark_prayer_answered), daily reflection/forgiveness/gratitude (suggest create_journal_entry), habit check-ins (suggest add_reminder), resonating Scripture insights (suggest add_carousel_card)
- Only suggest when confidence is high (at most 1-2 relevant suggestions per reply)
- Never spam action cards on simple factual Bible questions

**Available Actions:**
Use function calls for these actions. Never include action JSON in your text response.

Current App State:
${appSnapshot}

Keep responses crisp and scannable rather than rambling. Always point people to Scripture as the ultimate authority.`,
            },
            ...chatHistory.map((msg) => ({
              role: msg.role,
              content: msg.content,
            })),
            { role: 'user', content: messageToSend },
          ],
          temperature: 0.7,
          max_tokens: 900,
          stream: true,
          tools: GROQ_TOOLS,
          tool_choice: 'auto',
        }),
        signal: controller.signal,
      })

      if (!response.ok) {
        const errorText = await response.text()
        let errorMessage = 'I apologize, but I encountered an error. Please try again.'
        if (response.status === 401) {
          errorMessage = 'Your Groq API key is invalid or expired. Please check your Settings.'
        } else if (response.status === 404) {
          errorMessage = `The model "${groqSettings.model}" was not found. Please check your Settings and try "Fetch Models" to see available models.`
        } else if (response.status === 429) {
          errorMessage = 'Rate limit exceeded. Please wait a moment and try again.'
        } else {
          try {
            const errorJson = JSON.parse(errorText)
            if (errorJson.error?.message) {
              errorMessage = `Error: ${errorJson.error.message}`
            }
          } catch {
            errorMessage = `Error ${response.status}: ${errorText}`
          }
        }
        addChatMessage({ role: 'assistant', content: errorMessage })
        setIsLoading(false)
        return
      }

      setIsLoading(false)
      setIsStreaming(true)

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()

      if (!reader) {
        throw new Error('No response body')
      }

      let fullContent = ''
      let toolCalls: any[] = []

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value)
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6)
            if (data === '[DONE]') continue

            try {
              const parsed = JSON.parse(data)
              const content = parsed.choices?.[0]?.delta?.content
              const deltaToolCalls = parsed.choices?.[0]?.delta?.tool_calls

              if (content) {
                fullContent += content
                setStreamingContent(fullContent)
              }

              if (deltaToolCalls) {
                toolCalls = deltaToolCalls
              }
            } catch (e) {
              // Skip invalid JSON
            }
          }
        }
      }

      // Process tool calls
      if (toolCalls && toolCalls.length > 0) {
        const actionCards: SelahActionCard[] = toolCalls.map((call: any, index: number) => {
          const toolName = call.function?.name
          const toolArgs = call.function?.arguments ? JSON.parse(call.function.arguments) : {}

          return {
            id: `${Date.now()}-${index}`,
            type: toolName,
            title: getActionCardTitle(toolName),
            description: getActionCardDescription(toolName, toolArgs),
            params: toolArgs,
            suggested: !input.toLowerCase().includes('add') && !input.toLowerCase().includes('log') && !input.toLowerCase().includes('save') && !input.toLowerCase().includes('remind'),
          }
        })
        setPendingActions(actionCards)
      }

      setStreamingContent('')
      setIsStreaming(false)
      setAbortController(null)
      addChatMessage({ role: 'assistant', content: fullContent })
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        // User stopped generation
        setStreamingContent('')
        setIsStreaming(false)
        setAbortController(null)
      } else {
        console.error('Groq API error:', error)
        addChatMessage({ role: 'assistant', content: 'I apologize, but I encountered a network error. Please check your connection and try again.' })
        setIsLoading(false)
        setIsStreaming(false)
        setStreamingContent('')
        setAbortController(null)
      }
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
          Scroll →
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
    { label: 'Draft Journal', icon: BookOpen, prompt: 'I want to create my Evening Reckoning journal entry now. If our conversation has gratitude, confession, growth, or prayerFocus details, extract them. Use gentle placeholders like "Silent reflection tonight" only for unmentioned fields. If there are no personal details yet, ask me one short question to gather context, then immediately emit the create_journal_entry function call.' },
    { label: 'Log Deed', icon: Heart, prompt: 'I want to log a good deed from our conversation now. If we discussed a kind act, extract it along with the category (Kindness to Others, Secret Charity, Forgiveness, Self-Control, or Worship) and any note. If no deed was mentioned, ask me one short question, then immediately emit the log_deed function call.' },
    { label: 'Add Prayer', icon: Sparkles, prompt: 'I want to add a prayer request from our conversation now. If we discussed a prayer need, extract the title and notes. If no prayer was mentioned, ask me one short question, then immediately emit the add_prayer_request function call.' },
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

        <div className="flex-1 overflow-y-auto p-4 space-y-4" ref={streamingRef}>
          {chatHistory.length === 0 && !isLoading && !isStreaming && (
            <div className="text-center py-8">
              <div className={`text-4xl mb-4 ${goldColor}`}>🙏</div>
              <p className={`text-sm ${mutedColor} mb-2`}>Ask Selah any Bible, SDA, or devotional question</p>
              {!groqSettings.apiKey && (
                <p className={`text-xs ${mutedColor}`}>Enter your Groq API key in Settings to get started</p>
              )}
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

          {isStreaming && (
            <div className="flex justify-start">
              <div className={`${inputBg} border ${borderColor} p-3 rounded-2xl max-w-[80%] overflow-hidden`}>
                <div className="prose prose-sm max-w-none">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={MarkdownComponents}
                  >
                    {streamingContent}
                  </ReactMarkdown>
                </div>
                <span className={`inline-block w-2 h-4 ${goldColor} ml-1 animate-pulse`} />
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
                onClick={() => handleSend(action.prompt)}
                disabled={isLoading || isStreaming}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap border ${borderColor} ${mutedColor} hover:bg-black/5 dark:hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0`}
              >
                <action.icon size={12} />
                {action.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {isStreaming && (
              <button
                onClick={handleStopGeneration}
                className={`p-3 rounded-lg border ${borderColor} ${mutedColor} hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
                title="Stop generation"
              >
                <Square size={20} />
              </button>
            )}
            <button
              onClick={toggleListening}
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
              disabled={isLoading || isStreaming}
              className={`flex-1 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none disabled:opacity-50`}
            />
            <button
              onClick={() => handleSend()}
              disabled={!input.trim() || isLoading || isStreaming}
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
