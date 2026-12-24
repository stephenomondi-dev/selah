import React, { useState, useEffect } from 'react'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { Sun, Coffee, Moon, Bed, Heart, Shield as ShieldIcon, X, CheckCircle, RotateCcw, Plus, Edit, Search } from 'lucide-react'
import ConfirmModal from '../components/ConfirmModal'

const emergencyScriptures = [
  { text: 'No temptation has overtaken you except such as is common to man; but God is faithful, who will not allow you to be tempted beyond what you are able.', reference: '1 Corinthians 10:13' },
  { text: 'Therefore submit to God. Resist the devil and he will flee from you.', reference: 'James 4:7' },
  { text: 'Create in me a clean heart, O God, and renew a steadfast spirit within me.', reference: 'Psalm 51:10' },
  { text: 'Finally, brethren, whatever things are true, noble, just, pure, lovely, of good report, if there is any virtue and if there is anything praiseworthy—meditate on these things.', reference: 'Philippians 4:8' },
  { text: 'Casting down arguments and every high thing that exalts itself against the knowledge of God, bringing every thought into captivity to the obedience of Christ.', reference: '2 Corinthians 10:5' },
]

const distractionPrompts = [
  'Drink a glass of water',
  'Stand up and walk around',
  'Pray aloud',
  'Read a Scripture verse',
  'Call or text a friend',
  'Do 10 jumping jacks',
  'Wash your hands with cold water',
  'Sing a hymn',
]

const EmergencyShield: React.FC<{
  isOpen: boolean
  onClose: () => void
  theme: 'night' | 'day'
}> = ({ isOpen, onClose, theme }) => {
  const [breathingPhase, setBreathingPhase] = useState<'inhale' | 'hold' | 'exhale' | 'rest'>('inhale')
  const [breathCount, setBreathCount] = useState(4)
  const [scriptureIndex, setScriptureIndex] = useState(0)
  const [showDistraction, setShowDistraction] = useState(false)
  const [countdown, setCountdown] = useState(60)
  const [distractionPrompt, setDistractionPrompt] = useState('')

  const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'
  const bgColor = theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'
  const textColor = theme === 'night' ? 'text-night-text' : 'text-day-ink'

  useEffect(() => {
    if (!isOpen) {
      setBreathingPhase('inhale')
      setBreathCount(4)
      setScriptureIndex(0)
      setShowDistraction(false)
      setCountdown(60)
      return
    }

    const breathingInterval = setInterval(() => {
      setBreathCount((prev) => {
        if (prev > 1) return prev - 1
        switch (breathingPhase) {
          case 'inhale':
            setBreathingPhase('hold')
            return 4
          case 'hold':
            setBreathingPhase('exhale')
            return 4
          case 'exhale':
            setBreathingPhase('rest')
            return 4
          case 'rest':
            setBreathingPhase('inhale')
            return 4
        }
      })
    }, 1000)

    return () => clearInterval(breathingInterval)
  }, [isOpen, breathingPhase])

  useEffect(() => {
    if (!isOpen) return

    const scriptureInterval = setInterval(() => {
      setScriptureIndex((prev) => (prev + 1) % emergencyScriptures.length)
    }, 8000)

    return () => clearInterval(scriptureInterval)
  }, [isOpen])

  useEffect(() => {
    if (showDistraction && countdown > 0) {
      const timer = setInterval(() => {
        setCountdown((prev) => prev - 1)
      }, 1000)
      return () => clearInterval(timer)
    }
  }, [showDistraction, countdown])

  const handleStartDistraction = () => {
    const randomIndex = Math.floor(Math.random() * distractionPrompts.length)
    setDistractionPrompt(distractionPrompts[randomIndex])
    setShowDistraction(true)
    setCountdown(60)
  }

  const handleVictoryClaimed = () => {
    onClose()
  }

  if (!isOpen) return null

  const phaseText = {
    inhale: 'Inhale',
    hold: 'Hold',
    exhale: 'Exhale',
    rest: 'Rest',
  }

  return (
    <div className={`fixed inset-0 md:absolute md:inset-0 md:rounded-[2.5rem] z-50 ${bgColor} ${textColor} flex flex-col`}>
      <div className="flex items-center justify-between p-4">
        <h2 className="font-display text-xl font-semibold">Emergency Shield</h2>
        <button onClick={onClose} className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10">
          <X size={24} />
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-4 space-y-8">
        {!showDistraction ? (
          <>
            <div className="text-center">
              <div className="relative w-48 h-48 mx-auto mb-4">
                <div
                  className={`absolute inset-0 rounded-full transition-all duration-1000 ${
                    breathingPhase === 'inhale' ? 'scale-100' : 'scale-75'
                  }`}
                  style={{
                    background: `radial-gradient(circle, ${theme === 'night' ? '#E2B857' : '#C59B27'}40 0%, transparent 70%)`,
                  }}
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <p className={`text-4xl font-bold ${goldColor}`}>{breathCount}</p>
                    <p className={`text-lg ${goldColor}`}>{phaseText[breathingPhase]}</p>
                  </div>
                </div>
              </div>
              <p className={`text-sm ${goldColor} mb-2`}>4-4-4-4 Breathing</p>
              <p className={`text-xs opacity-70`}>Inhale • Hold • Exhale • Rest</p>
            </div>

            <div className={`${theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'} rounded-xl p-6 max-w-sm border ${theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'}`}>
              <p className={`text-sm italic font-display mb-2 ${goldColor}`}>
                {emergencyScriptures[scriptureIndex].text}
              </p>
              <p className={`text-xs opacity-70`}>{emergencyScriptures[scriptureIndex].reference}</p>
            </div>

            <button
              onClick={handleStartDistraction}
              className={`px-6 py-3 rounded-lg bg-night-gold dark:bg-night-gold bg-day-gold text-white font-medium hover:opacity-90 transition-opacity`}
            >
              Start 60-Second Action
            </button>
          </>
        ) : (
          <div className="text-center space-y-6">
            <div className="relative w-32 h-32 mx-auto">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="none"
                  className="opacity-20"
                />
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  stroke={theme === 'night' ? '#E2B857' : '#C59B27'}
                  strokeWidth="8"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 56}
                  strokeDashoffset={2 * Math.PI * 56 * (1 - countdown / 60)}
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className={`text-3xl font-bold ${goldColor}`}>{countdown}</span>
              </div>
            </div>

            <div>
              <p className={`text-sm ${goldColor} mb-2`}>Do this now:</p>
              <p className="text-2xl font-semibold">{distractionPrompt}</p>
            </div>

            <button
              onClick={handleVictoryClaimed}
              className={`flex items-center gap-2 px-6 py-3 rounded-lg bg-green-600 text-white font-medium hover:opacity-90 transition-opacity`}
            >
              <CheckCircle size={20} />
              Victory Claimed
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

const Shield: React.FC = () => {
  const { theme, prayerRhythm, togglePrayerRhythm, silentHeartPrayerCount, incrementSilentHeartPrayer, resetSilentHeartPrayer, sabbathPrepChecklist, toggleSabbathPrepItem, addSabbathPrepItem, updateSabbathPrepItem, deleteSabbathPrepItem, prayerRequests, addPrayerRequest, updatePrayerRequest, deletePrayerRequest, sabbathSettings } = useApp()
  const { showToast } = useToast()
  const [emergencyOpen, setEmergencyOpen] = useState(false)
  const [sabbathCountdown, setSabbathCountdown] = useState<string>('')
  const [newSabbathItem, setNewSabbathItem] = useState('')
  const [editingSabbathItem, setEditingSabbathItem] = useState<{ id: string; task: string } | null>(null)
  const [newPrayerRequest, setNewPrayerRequest] = useState('')
  const [editingPrayerRequest, setEditingPrayerRequest] = useState<{ id: string; title: string; notes?: string; testimony?: string } | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: string | null; type: 'sabbath' | 'prayer' }>({ isOpen: false, id: null, type: 'sabbath' })
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<'all' | 'active' | 'answered'>('all')

  const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'
  const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'
  const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
  const inputBg = theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'

  const prayerPeriods = [
    { key: 'morning' as const, label: 'Morning', icon: Sun },
    { key: 'midday' as const, label: 'Midday', icon: Coffee },
    { key: 'evening' as const, label: 'Evening', icon: Moon },
    { key: 'bedtime' as const, label: 'Bedtime', icon: Bed },
  ]

  useEffect(() => {
    const calculateSabbathCountdown = () => {
      const now = new Date()
      const day = now.getDay()
      const currentHours = now.getHours()

      const fridayHour = sabbathSettings?.fridaySunsetHour || 18
      const fridayMinute = sabbathSettings?.fridaySunsetMinute || 0

      let targetFriday = new Date(now)
      if (day <= 5) {
        targetFriday.setDate(now.getDate() + (5 - day))
      } else {
        targetFriday.setDate(now.getDate() + (5 + 7 - day))
      }
      targetFriday.setHours(fridayHour, fridayMinute, 0, 0)

      if (day === 5 && currentHours >= fridayHour) {
        targetFriday.setDate(now.getDate() + 7)
      }

      const diff = targetFriday.getTime() - now.getTime()
      const days = Math.floor(diff / (1000 * 60 * 60 * 24))
      const remainingHours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))

      if (days > 0) {
        setSabbathCountdown(`${days}d ${remainingHours}h ${mins}m`)
      } else {
        setSabbathCountdown(`${remainingHours}h ${mins}m`)
      }
    }

    calculateSabbathCountdown()
    const interval = setInterval(calculateSabbathCountdown, 60000)
    return () => clearInterval(interval)
  }, [sabbathSettings])

  const handleAddSabbathItem = () => {
    if (newSabbathItem.trim()) {
      addSabbathPrepItem(newSabbathItem)
      setNewSabbathItem('')
    }
  }

  const handleEditSabbathItem = () => {
    if (editingSabbathItem && editingSabbathItem.task.trim()) {
      updateSabbathPrepItem(editingSabbathItem.id, editingSabbathItem.task)
      setEditingSabbathItem(null)
    }
  }

  const handleDeleteSabbathItem = (id: string) => {
    setDeleteConfirm({ isOpen: true, id, type: 'sabbath' })
  }

  const handleAddPrayerRequest = () => {
    if (newPrayerRequest.trim()) {
      addPrayerRequest({ title: newPrayerRequest, answered: false })
      setNewPrayerRequest('')
      showToast('success', 'Prayer request added')
    }
  }

  const handleEditPrayerRequest = () => {
    if (editingPrayerRequest && editingPrayerRequest.title.trim()) {
      updatePrayerRequest(editingPrayerRequest.id, {
        title: editingPrayerRequest.title,
        notes: editingPrayerRequest.notes,
        testimony: editingPrayerRequest.testimony,
      })
      setEditingPrayerRequest(null)
      showToast('success', 'Prayer request updated')
    }
  }

  const handleDeletePrayerRequest = (id: string) => {
    setDeleteConfirm({ isOpen: true, id, type: 'prayer' })
  }

  const confirmDelete = () => {
    if (deleteConfirm.id) {
      if (deleteConfirm.type === 'sabbath') {
        deleteSabbathPrepItem(deleteConfirm.id)
        showToast('success', 'Sabbath item deleted')
      } else if (deleteConfirm.type === 'prayer') {
        deletePrayerRequest(deleteConfirm.id)
        showToast('success', 'Prayer request deleted')
      }
      setDeleteConfirm({ isOpen: false, id: null, type: 'sabbath' })
    }
  }

  const filteredPrayerRequests = (prayerRequests || []).filter(p => {
    if (!searchQuery) return true
    const query = searchQuery.toLowerCase()
    return p.title.toLowerCase().includes(query) || (p.notes?.toLowerCase().includes(query) || false)
  }).filter(p => {
    if (filterType === 'all') return true
    if (filterType === 'active') return !p.answered
    if (filterType === 'answered') return p.answered
    return true
  })

  return (
    <div className="p-4 space-y-6 relative h-full">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold">Shield</h1>
        <p className={`text-sm ${mutedColor}`}>Prayer and victory</p>
      </div>

      <div className="space-y-3">
        <h3 className={`font-display text-lg font-semibold ${goldColor}`}>Daily Prayer Rhythm</h3>
        <div className="grid grid-cols-2 gap-3">
          {prayerPeriods.map((period) => {
            const Icon = period.icon
            const isChecked = prayerRhythm[period.key]
            return (
              <button
                key={period.key}
                onClick={() => togglePrayerRhythm(period.key)}
                className={`${bgColor} p-4 rounded-xl border ${borderColor} flex flex-col items-center gap-2 transition-all ${
                  isChecked ? `ring-2 ${theme === 'night' ? 'ring-night-gold' : 'ring-day-gold'}` : ''
                }`}
              >
                <Icon size={24} className={isChecked ? goldColor : mutedColor} />
                <span className="text-sm">{period.label}</span>
                {isChecked && <CheckCircle size={16} className={goldColor} />}
              </button>
            )
          })}
        </div>
      </div>

      <div className={`${bgColor} rounded-xl p-4 border ${borderColor}`}>
        <h3 className={`font-display text-lg font-semibold mb-3 ${goldColor}`}>Silent Heart Prayer</h3>
        <p className={`text-xs mb-4 ${mutedColor}`}>1 Samuel 1:13; 1 Thessalonians 5:17</p>
        <div className="flex items-center justify-between">
          <div>
            <span className={`text-3xl font-bold ${goldColor}`}>{silentHeartPrayerCount}</span>
            <p className={`text-xs ${mutedColor}`}>Today</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={incrementSilentHeartPrayer}
              className={`w-16 h-16 rounded-full bg-night-gold dark:bg-night-gold bg-day-gold text-white flex items-center justify-center hover:opacity-90 transition-opacity`}
            >
              <Heart size={24} />
            </button>
            <button
              onClick={resetSilentHeartPrayer}
              className={`p-3 rounded-full border ${borderColor} ${mutedColor} hover:bg-black/5 dark:hover:bg-white/10`}
            >
              <RotateCcw size={20} />
            </button>
          </div>
        </div>
      </div>

      <div className={`${bgColor} rounded-xl p-4 border ${borderColor}`}>
        <h3 className={`font-display text-lg font-semibold mb-2 ${goldColor}`}>Emergency Shield</h3>
        <p className={`text-xs mb-4 ${mutedColor}`}>For bad thoughts and temptation</p>
        <button
          onClick={() => setEmergencyOpen(true)}
          className={`w-full p-4 rounded-lg bg-red-600 text-white font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2`}
        >
          <ShieldIcon size={20} />
          Activate Shield
        </button>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className={`font-display text-lg font-semibold ${goldColor}`}>Sabbath Preparation</h3>
          <div className={`text-sm ${goldColor} font-medium`}>{sabbathCountdown}</div>
        </div>
        <p className={`text-xs ${mutedColor}`}>Until Friday sunset (6:00 PM)</p>

        {editingSabbathItem && (
          <div className={`${bgColor} rounded-xl p-3 border ${borderColor}`}>
            <input
              type="text"
              value={editingSabbathItem.task}
              onChange={(e) => setEditingSabbathItem({ ...editingSabbathItem, task: e.target.value })}
              className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg mb-2`}
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={handleEditSabbathItem}
                className={`flex-1 p-2 text-sm bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity`}
              >
                Save
              </button>
              <button
                onClick={() => setEditingSabbathItem(null)}
                className={`p-2 text-sm border ${borderColor} rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          {sabbathPrepChecklist.map((item) => (
            <div
              key={item.id}
              className={`${bgColor} p-3 rounded-lg border ${borderColor} flex items-center justify-between`}
            >
              <div className="flex items-center gap-3">
                <button
                  onClick={() => toggleSabbathPrepItem(item.id)}
                  className={`${item.completed ? goldColor : mutedColor}`}
                >
                  {item.completed ? <CheckCircle size={20} /> : <div className="w-5 h-5 rounded-full border-2 border-current" />}
                </button>
                <span className={`text-sm ${item.completed ? 'line-through opacity-50' : ''}`}>{item.task}</span>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() => setEditingSabbathItem({ id: item.id, task: item.task })}
                  className={`p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
                >
                  <Edit size={16} />
                </button>
                <button
                  onClick={() => handleDeleteSabbathItem(item.id)}
                  className={`p-1 rounded hover:bg-red-500/10 text-red-500`}
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={newSabbathItem}
            onChange={(e) => setNewSabbathItem(e.target.value)}
            placeholder="Add preparation task..."
            className={`flex-1 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
            onKeyPress={(e) => e.key === 'Enter' && handleAddSabbathItem()}
          />
          <button
            onClick={handleAddSabbathItem}
            disabled={!newSabbathItem.trim()}
            className={`px-4 py-3 rounded-lg bg-night-gold dark:bg-night-gold bg-day-gold text-white hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            Add
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className={`font-display text-lg font-semibold ${goldColor}`}>Personal Prayer Requests</h3>
          <span className={`text-xs ${mutedColor}`}>{filteredPrayerRequests.length} of {prayerRequests.length}</span>
        </div>
        <p className={`text-xs ${mutedColor}`}>Track your prayers and God's answers</p>

        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${mutedColor}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search prayers..."
              className={`w-full pl-9 pr-3 py-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as 'all' | 'active' | 'answered')}
            className={`px-3 py-2 text-sm ${inputBg} border ${borderColor} rounded-lg ${mutedColor}`}
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="answered">Answered</option>
          </select>
        </div>

        {editingPrayerRequest && (
          <div className={`${bgColor} rounded-xl p-3 border ${borderColor}`}>
            <input
              type="text"
              value={editingPrayerRequest.title}
              onChange={(e) => setEditingPrayerRequest({ ...editingPrayerRequest, title: e.target.value })}
              placeholder="Prayer request title..."
              className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg mb-2`}
              autoFocus
            />
            <textarea
              value={editingPrayerRequest.notes || ''}
              onChange={(e) => setEditingPrayerRequest({ ...editingPrayerRequest, notes: e.target.value })}
              placeholder="Additional notes (optional)..."
              className={`w-full h-16 p-2 text-sm ${inputBg} border ${borderColor} rounded-lg mb-2 resize-none`}
            />
            <textarea
              value={editingPrayerRequest.testimony || ''}
              onChange={(e) => setEditingPrayerRequest({ ...editingPrayerRequest, testimony: e.target.value })}
              placeholder="Testimony of how God answered (optional)..."
              className={`w-full h-16 p-2 text-sm ${inputBg} border ${borderColor} rounded-lg mb-2 resize-none`}
            />
            <div className="flex gap-2">
              <button
                onClick={handleEditPrayerRequest}
                className={`flex-1 p-2 text-sm bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity`}
              >
                Save
              </button>
              <button
                onClick={() => setEditingPrayerRequest(null)}
                className={`p-2 text-sm border ${borderColor} rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          {filteredPrayerRequests.map((request) => (
            <div
              key={request.id}
              className={`${bgColor} p-3 rounded-lg border ${borderColor}`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex-1">
                  <p className="text-sm font-medium">{request.title}</p>
                  {request.notes && (
                    <p className={`text-xs ${mutedColor} mt-1`}>{request.notes}</p>
                  )}
                  {request.testimony && (
                    <p className={`text-xs ${goldColor} mt-1`}>Answered: {request.testimony}</p>
                  )}
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => updatePrayerRequest(request.id, { answered: !request.answered })}
                    className={`p-1 rounded ${request.answered ? goldColor : mutedColor}`}
                    title={request.answered ? 'Mark as unanswered' : 'Mark as answered'}
                  >
                    <CheckCircle size={16} />
                  </button>
                  <button
                    onClick={() => setEditingPrayerRequest({ id: request.id, title: request.title, notes: request.notes, testimony: request.testimony })}
                    className={`p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
                  >
                    <Edit size={16} />
                  </button>
                  <button
                    onClick={() => handleDeletePrayerRequest(request.id)}
                    className={`p-1 rounded hover:bg-red-500/10 text-red-500`}
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={newPrayerRequest}
            onChange={(e) => setNewPrayerRequest(e.target.value)}
            placeholder="Add prayer request..."
            className={`flex-1 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
            onKeyPress={(e) => e.key === 'Enter' && handleAddPrayerRequest()}
          />
          <button
            onClick={handleAddPrayerRequest}
            disabled={!newPrayerRequest.trim()}
            className={`px-4 py-3 rounded-lg bg-night-gold dark:bg-night-gold bg-day-gold text-white hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <Plus size={20} />
          </button>
        </div>
      </div>

      <EmergencyShield isOpen={emergencyOpen} onClose={() => setEmergencyOpen(false)} theme={theme} />

      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, id: null, type: 'sabbath' })}
        onConfirm={confirmDelete}
        title={deleteConfirm.type === 'sabbath' ? 'Delete Sabbath Item' : 'Delete Prayer Request'}
        message={deleteConfirm.type === 'sabbath' ? 'Are you sure you want to delete this Sabbath preparation item?' : 'Are you sure you want to delete this prayer request?'}
        confirmText="Delete"
        variant="danger"
        theme={theme}
      />
    </div>
  )
}

export default Shield
