import React, { useState, useEffect } from 'react'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import type { NightlyReckoning, Reminder } from '../types'
import { BookOpen, Bell, CheckCircle, X, Trash2, Plus, Edit, Search } from 'lucide-react'
import ConfirmModal from '../components/ConfirmModal'

const Journal: React.FC = () => {
  const { theme, nightlyReckonings, addNightlyReckoning, deleteNightlyReckoning, reminders, addReminder, updateReminder, toggleReminder, deleteReminder, loggedDeeds, prayerRequests } = useApp()
  const { showToast } = useToast()
  const [showForm, setShowForm] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>('default')
  const [showNotificationSettings, setShowNotificationSettings] = useState(false)
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null)
  const [showReminderForm, setShowReminderForm] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: string | null; type: 'reminder' | 'reckoning' }>({ isOpen: false, id: null, type: 'reminder' })
  const [newReminder, setNewReminder] = useState({ title: '', time: '07:00', message: '' })
  const [searchQuery, setSearchQuery] = useState('')

  const [formState, setFormState] = useState({
    date: new Date().toISOString().split('T')[0],
    gratitude: '',
    confession: '',
    growth: '',
    prayerFocus: '',
  })

  const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'
  const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'
  const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
  const inputBg = theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'
  const textColor = theme === 'night' ? 'text-night-text' : 'text-day-ink'

  useEffect(() => {
    if ('Notification' in window) {
      setNotificationPermission(Notification.permission)
    }
  }, [])

  const requestNotificationPermission = async () => {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission()
      setNotificationPermission(permission)
    }
  }

  const testNotification = () => {
    if ('Notification' in window && notificationPermission === 'granted') {
      new Notification('Selah Test', {
        body: 'This is a test notification from Selah.',
        icon: './favicon.svg',
      })
    }
  }

  const handleSubmit = () => {
    if (formState.gratitude || formState.confession || formState.growth || formState.prayerFocus) {
      addNightlyReckoning(formState)
      setFormState({
        date: new Date().toISOString().split('T')[0],
        gratitude: '',
        confession: '',
        growth: '',
        prayerFocus: '',
      })
      setShowForm(false)
      setSubmitted(true)
      showToast('success', 'Evening reckoning saved')
      setTimeout(() => setSubmitted(false), 3000)
    }
  }

  const [reflectionPrompt, setReflectionPrompt] = useState(false)

  const handleReflectPrompt = () => {
    setReflectionPrompt(true)
  }

  const formatDate = (timestamp: string): string => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  const formatTime = (timestamp: string): string => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const groupedReckonings = (nightlyReckonings ?? []).reduce((acc, reckoning) => {
    const date = reckoning.date || formatDate(reckoning.timestamp)
    if (!acc[date]) acc[date] = []
    acc[date].push(reckoning)
    return acc
  }, {} as Record<string, NightlyReckoning[]>)

  const sortedDates = Object.keys(groupedReckonings).sort((a, b) => 
    new Date(b).getTime() - new Date(a).getTime()
  )

  const handleAddReminder = () => {
    if (newReminder.title) {
      addReminder({
        title: newReminder.title,
        time: newReminder.time,
        message: newReminder.message,
        enabled: true,
        days: [0, 1, 2, 3, 4, 5, 6],
      })
      setNewReminder({ title: '', time: '07:00', message: '' })
      setShowReminderForm(false)
      showToast('success', 'Reminder added')
    }
  }

  const handleEditReminder = () => {
    if (editingReminder) {
      updateReminder(editingReminder.id, {
        title: newReminder.title,
        time: newReminder.time,
        message: newReminder.message,
      })
      setEditingReminder(null)
      setNewReminder({ title: '', time: '07:00', message: '' })
      setShowReminderForm(false)
      showToast('success', 'Reminder updated')
    }
  }

  const handleDeleteReminder = (id: string) => {
    setDeleteConfirm({ isOpen: true, id, type: 'reminder' })
  }

  const getWeeklySnapshot = () => {
    const today = new Date()
    const sevenDaysAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000)
    
    const recentDeeds = (loggedDeeds || []).filter(d => new Date(d.timestamp) >= sevenDaysAgo)
    const answeredPrayers = (prayerRequests || []).filter(p => p.answered && new Date(p.timestamp) >= sevenDaysAgo)
    const recentReckonings = (nightlyReckonings || []).filter(r => new Date(r.timestamp) >= sevenDaysAgo)
    
    return {
      deedsCount: recentDeeds.length,
      answeredPrayersCount: answeredPrayers.length,
      reckoningsCount: recentReckonings.length,
    }
  }

  const weeklySnapshot = getWeeklySnapshot()

  const filteredReckonings = (nightlyReckonings ?? []).filter(r => {
    if (!searchQuery) return true
    const query = searchQuery.toLowerCase()
    return r.gratitude.toLowerCase().includes(query) ||
           r.confession.toLowerCase().includes(query) ||
           r.growth.toLowerCase().includes(query) ||
           r.prayerFocus.toLowerCase().includes(query)
  })

  const filteredGroupedReckonings = filteredReckonings.reduce((acc, reckoning) => {
    const date = reckoning.date || formatDate(reckoning.timestamp)
    if (!acc[date]) acc[date] = []
    acc[date].push(reckoning)
    return acc
  }, {} as Record<string, NightlyReckoning[]>)

  const handleDeleteReckoning = (id: string) => {
    setDeleteConfirm({ isOpen: true, id, type: 'reckoning' })
  }

  const confirmDelete = () => {
    if (deleteConfirm.id) {
      if (deleteConfirm.type === 'reminder') {
        deleteReminder(deleteConfirm.id)
        showToast('success', 'Reminder deleted')
      } else if (deleteConfirm.type === 'reckoning') {
        deleteNightlyReckoning(deleteConfirm.id)
        showToast('success', 'Reckoning deleted')
      }
      setDeleteConfirm({ isOpen: false, id: null, type: 'reminder' })
    }
  }

  return (
    <div className="p-4 space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold">Evening Reckoning</h1>
        <p className={`text-sm ${mutedColor}`}>Before the Throne self-examination</p>
      </div>

      <div className={`flex gap-2 p-3 rounded-xl ${bgColor} border ${borderColor}`}>
        <div className="flex-1 text-center">
          <p className={`text-2xl font-semibold ${goldColor}`}>{weeklySnapshot.deedsCount}</p>
          <p className={`text-xs ${mutedColor}`}>Deeds</p>
        </div>
        <div className="flex-1 text-center">
          <p className={`text-2xl font-semibold ${goldColor}`}>{weeklySnapshot.answeredPrayersCount}</p>
          <p className={`text-xs ${mutedColor}`}>Answered</p>
        </div>
        <div className="flex-1 text-center">
          <p className={`text-2xl font-semibold ${goldColor}`}>{weeklySnapshot.reckoningsCount}</p>
          <p className={`text-xs ${mutedColor}`}>Reckonings</p>
        </div>
      </div>

      {submitted && (
        <>
          <div className={`p-4 rounded-lg bg-green-500/20 text-green-600 dark:text-green-400`}>
            <div className="flex items-center gap-2">
              <CheckCircle size={20} />
              <span className="font-medium">Tonight's reckoning sealed</span>
            </div>
          </div>
          {!reflectionPrompt && (
            <button
              onClick={handleReflectPrompt}
              className={`w-full p-4 rounded-lg ${bgColor} border ${borderColor} ${textColor} hover:opacity-80 transition-opacity`}
            >
              What is one thing worth carrying from today's reading into tomorrow?
            </button>
          )}
          {reflectionPrompt && (
            <div className={`p-4 rounded-lg ${bgColor} border ${borderColor}`}>
              <p className={`text-sm ${mutedColor} mb-2`}>What is one thing worth carrying from today's reading into tomorrow?</p>
              <textarea
                placeholder="Reflect on your day..."
                className={`w-full h-20 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
              />
              <button
                onClick={() => setReflectionPrompt(false)}
                className={`mt-2 px-4 py-2 rounded-lg ${goldColor} hover:opacity-80 transition-opacity text-sm`}
              >
                Save Reflection
              </button>
            </div>
          )}
        </>
      )}

      {!showForm ? (
        <button
          onClick={() => setShowForm(true)}
          className={`w-full flex items-center justify-center gap-2 p-4 rounded-lg ${bgColor} border ${borderColor} ${goldColor} hover:opacity-80 transition-opacity`}
        >
          <BookOpen size={20} />
          <span className="font-medium">Start Tonight's Reckoning</span>
        </button>
      ) : (
        <div className={`${bgColor} rounded-xl p-4 border ${borderColor}`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className={`font-display text-lg font-semibold ${goldColor}`}>Nightly Check-In</h3>
            <button onClick={() => setShowForm(false)} className={`p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}>
              <X size={20} />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className={`block text-sm font-medium mb-2 ${goldColor}`}>
                What am I grateful to God for today?
              </label>
              <textarea
                value={formState.gratitude}
                onChange={(e) => setFormState({ ...formState, gratitude: e.target.value })}
                placeholder="Count your blessings..."
                className={`w-full h-20 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
              />
            </div>

            <div>
              <label className={`block text-sm font-medium mb-2 ${goldColor}`}>
                Where did I fall short or need forgiveness?
              </label>
              <textarea
                value={formState.confession}
                onChange={(e) => setFormState({ ...formState, confession: e.target.value })}
                placeholder="Confess and release..."
                className={`w-full h-20 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
              />
            </div>

            <div>
              <label className={`block text-sm font-medium mb-2 ${goldColor}`}>
                Where did I grow or see victory today?
              </label>
              <textarea
                value={formState.growth}
                onChange={(e) => setFormState({ ...formState, growth: e.target.value })}
                placeholder="Reflect on spiritual progress..."
                className={`w-full h-20 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
              />
            </div>

            <div>
              <label className={`block text-sm font-medium mb-2 ${goldColor}`}>
                What is my prayer focus for tomorrow?
              </label>
              <textarea
                value={formState.prayerFocus}
                onChange={(e) => setFormState({ ...formState, prayerFocus: e.target.value })}
                placeholder="Commit your requests to God..."
                className={`w-full h-20 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
              />
            </div>

            <button
              onClick={handleSubmit}
              disabled={!formState.gratitude && !formState.confession && !formState.growth && !formState.prayerFocus}
              className={`w-full p-3 bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed font-medium`}
            >
              Seal Tonight's Reckoning
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className={`font-display text-lg font-semibold ${goldColor}`}>Past Reckonings</h3>
          <span className={`text-xs ${mutedColor}`}>{filteredReckonings.length} entries</span>
        </div>

        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${mutedColor}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reckonings..."
              className={`w-full pl-9 pr-3 py-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
            />
          </div>
        </div>

        {sortedDates.length === 0 ? (
          <div className="text-center py-4">
            <p className={`text-sm ${mutedColor}`}>No reckonings yet</p>
            <p className={`text-xs ${mutedColor} mt-1 opacity-70`}>Start with gratitude—small steps build lasting habits.</p>
          </div>
        ) : (
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {Object.keys(filteredGroupedReckonings).sort((a, b) => new Date(b).getTime() - new Date(a).getTime()).map((date) => (
              <div key={date}>
                <h4 className={`text-sm font-medium mb-2 ${goldColor}`}>{date}</h4>
                <div className="space-y-2">
                  {filteredGroupedReckonings[date].map((reckoning) => (
                    <div
                      key={reckoning.id}
                      className={`${bgColor} p-3 rounded-lg border ${borderColor}`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <span className={`text-xs ${mutedColor}`}>{formatTime(reckoning.timestamp)}</span>
                        <button
                          onClick={() => handleDeleteReckoning(reckoning.id)}
                          className={`p-1 rounded hover:bg-red-500/10 text-red-500`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      {reckoning.gratitude && (
                        <p className="text-sm mb-1"><span className={goldColor}>Gratitude:</span> {reckoning.gratitude}</p>
                      )}
                      {reckoning.confession && (
                        <p className="text-sm mb-1"><span className={goldColor}>Confession:</span> {reckoning.confession}</p>
                      )}
                      {reckoning.growth && (
                        <p className="text-sm mb-1"><span className={goldColor}>Growth:</span> {reckoning.growth}</p>
                      )}
                      {reckoning.prayerFocus && (
                        <p className="text-sm"><span className={goldColor}>Prayer Focus:</span> {reckoning.prayerFocus}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className={`font-display text-lg font-semibold ${goldColor}`}>Daily Reminders</h3>
          <div className="flex gap-2">
            <button
              onClick={() => {
                setEditingReminder(null)
                setNewReminder({ title: '', time: '07:00', message: '' })
                setShowReminderForm(!showReminderForm)
              }}
              className={`p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 ${goldColor}`}
            >
              <Plus size={20} />
            </button>
            <button
              onClick={() => setShowNotificationSettings(!showNotificationSettings)}
              className={`p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
            >
              <Bell size={20} />
            </button>
          </div>
        </div>

        {showReminderForm && (
          <div className={`${bgColor} rounded-xl p-4 border ${borderColor} space-y-3`}>
            <input
              type="text"
              value={newReminder.title}
              onChange={(e) => setNewReminder({ ...newReminder, title: e.target.value })}
              placeholder="Reminder title..."
              className={`w-full p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
            />
            <input
              type="time"
              value={newReminder.time}
              onChange={(e) => setNewReminder({ ...newReminder, time: e.target.value })}
              className={`w-full p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
            />
            <textarea
              value={newReminder.message}
              onChange={(e) => setNewReminder({ ...newReminder, message: e.target.value })}
              placeholder="Optional message..."
              className={`w-full h-16 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
            />
            <div className="flex gap-2">
              <button
                onClick={editingReminder ? handleEditReminder : handleAddReminder}
                disabled={!newReminder.title}
                className={`flex-1 p-3 bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {editingReminder ? 'Update' : 'Add'}
              </button>
              <button
                onClick={() => {
                  setShowReminderForm(false)
                  setEditingReminder(null)
                  setNewReminder({ title: '', time: '07:00', message: '' })
                }}
                className={`p-3 border ${borderColor} rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {showNotificationSettings && (
          <div className={`${bgColor} rounded-xl p-4 border ${borderColor} space-y-4`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Notification Permission</p>
                <p className={`text-xs ${mutedColor}`}>
                  {notificationPermission === 'granted' ? 'Enabled' : notificationPermission === 'denied' ? 'Denied' : 'Not requested'}
                </p>
              </div>
              {notificationPermission !== 'granted' && (
                <button
                  onClick={requestNotificationPermission}
                  className="px-3 py-2 text-sm bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity"
                >
                  Enable
                </button>
              )}
            </div>

            {notificationPermission === 'granted' && (
              <button
                onClick={testNotification}
                className="w-full p-2 text-sm border border-night-muted/30 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              >
                Test Notification
              </button>
            )}
          </div>
        )}

        <div className="space-y-2">
          {(reminders ?? []).map((reminder) => (
            <div
              key={reminder.id}
              className={`${bgColor} p-3 rounded-lg border ${borderColor} flex items-center justify-between`}
            >
              <div className="flex items-center gap-3">
                <button
                  onClick={() => toggleReminder(reminder.id)}
                  className={reminder.enabled ? goldColor : mutedColor}
                >
                  {reminder.enabled ? <CheckCircle size={20} /> : <div className="w-5 h-5 rounded-full border-2 border-current" />}
                </button>
                <div>
                  <p className="text-sm font-medium">{reminder.title}</p>
                  <p className={`text-xs ${mutedColor}`}>{reminder.time}</p>
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() => {
                    setEditingReminder(reminder)
                    setNewReminder({ title: reminder.title, time: reminder.time, message: reminder.message || '' })
                    setShowReminderForm(true)
                  }}
                  className={`p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
                >
                  <Edit size={16} />
                </button>
                <button
                  onClick={() => handleDeleteReminder(reminder.id)}
                  className={`p-1 rounded hover:bg-red-500/10 text-red-500`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, id: null, type: 'reminder' })}
        onConfirm={confirmDelete}
        title={deleteConfirm.type === 'reminder' ? 'Delete Reminder' : 'Delete Reckoning'}
        message={deleteConfirm.type === 'reminder' ? 'Are you sure you want to delete this reminder?' : 'Are you sure you want to delete this reckoning?'}
        confirmText="Delete"
        variant="danger"
        theme={theme}
      />
    </div>
  )
}

export default Journal
