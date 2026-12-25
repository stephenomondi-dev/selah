import React, { useState } from 'react'
import { useApp } from '../context/AppContext'
import { useNavigation } from '../App'
import { useToast } from '../context/ToastContext'
import type { CarouselCard } from '../types'
import { ChevronLeft, ChevronRight, Plus, Shield, Settings as SettingsIcon, X, Edit, Eye, EyeOff, Trash2, BookOpen } from 'lucide-react'
import ConfirmModal from '../components/ConfirmModal'
import { InstallButton } from '../components/InstallButton'

const formatDate = (date: Date): string => {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

const ProgressRing: React.FC<{
  progress: number
  max: number
  label: string
  onTap: () => void
  color: string
}> = ({ progress, max, label, onTap, color }) => {
  const radius = 28
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (progress / max) * circumference

  return (
    <button
      onClick={onTap}
      className="flex flex-col items-center gap-2 transition-transform active:scale-95 vitals-card"
    >
      <div className="relative w-20 h-20">
        <svg width="80" height="80" viewBox="0 0 80 80" className="transform -rotate-90">
          <circle
            cx="40"
            cy="40"
            r={radius}
            stroke="currentColor"
            strokeWidth="4"
            fill="none"
            className="opacity-20"
          />
          <circle
            cx="40"
            cy="40"
            r={radius}
            stroke={color}
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold">
          {progress}/{max}
        </span>
      </div>
      <span className="text-xs text-center leading-tight">{label}</span>
    </button>
  )
}

const Sanctuary: React.FC = () => {
  const { theme, dailyVitals, incrementPrayerCount, toggleBibleStudy, incrementPurityStreak, getTodayDeedsCount, carouselCards, addCarouselCard, updateCarouselCard, deleteCarouselCard, scriptureMemoryVerses, addScriptureMemoryVerse, updateScriptureMemoryVerse, deleteScriptureMemoryVerse, toggleScriptureMemoryMastery, checkFeatureAccess } = useApp()
  const { navigateTo } = useNavigation()
  const { showToast } = useToast()
  const [activeCard, setActiveCard] = useState(0)
  const [isAnimating, setIsAnimating] = useState(false)
  const [manageCardsOpen, setManageCardsOpen] = useState(false)
  const [newCard, setNewCard] = useState({ title: '', scripture: '', verses: '', description: '' })
  const [editCard, setEditCard] = useState<{ isOpen: boolean; card: CarouselCard | null }>({ isOpen: false, card: null })
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: string | null }>({ isOpen: false, id: null })
  const [hiddenCards, setHiddenCards] = useState<Set<string>>(new Set())
  const [newMemoryVerse, setNewMemoryVerse] = useState({ reference: '', text: '' })
  const [isAddingMemoryVerse, setIsAddingMemoryVerse] = useState(false)
  const [editingMemoryVerse, setEditingMemoryVerse] = useState<{ id: string; reference: string; text: string } | null>(null)
  const [deleteMemoryConfirm, setDeleteMemoryConfirm] = useState<{ isOpen: boolean; id: string | null }>({ isOpen: false, id: null })

  const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'
  const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'
  const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
  const inputBg = theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'
  const textColor = theme === 'night' ? 'text-night-text' : 'text-day-ink'

  const visibleCards = carouselCards.filter(card => !hiddenCards.has(card.id))

  const nextCard = () => {
    setIsAnimating(true)
    setTimeout(() => {
      setActiveCard((prev) => (prev + 1) % visibleCards.length)
      setIsAnimating(false)
    }, 200)
  }

  const prevCard = () => {
    setIsAnimating(true)
    setTimeout(() => {
      setActiveCard((prev) => (prev - 1 + visibleCards.length) % visibleCards.length)
      setIsAnimating(false)
    }, 200)
  }

  const todayDeeds = getTodayDeedsCount()

  const handleAddCard = () => {
    if (newCard.title && newCard.scripture && newCard.description) {
      addCarouselCard({
        title: newCard.title,
        scripture: newCard.scripture,
        verses: newCard.verses,
        description: newCard.description,
      })
      setNewCard({ title: '', scripture: '', verses: '', description: '' })
    }
  }

  const handleEditCard = () => {
    if (editCard.card) {
      updateCarouselCard(editCard.card.id, {
        title: newCard.title || editCard.card.title,
        scripture: newCard.scripture || editCard.card.scripture,
        verses: newCard.verses || editCard.card.verses,
        description: newCard.description || editCard.card.description,
      })
      setEditCard({ isOpen: false, card: null })
      setNewCard({ title: '', scripture: '', verses: '', description: '' })
    }
  }

  const handleDeleteCard = () => {
    if (deleteConfirm.id) {
      deleteCarouselCard(deleteConfirm.id)
      setDeleteConfirm({ isOpen: false, id: null })
    }
  }

  const handleAddMemoryVerse = () => {
    const featureCheck = checkFeatureAccess('scripture_verses')
    if (!featureCheck.allowed) {
      showToast('error', featureCheck.reason || 'Feature not available')
      setIsAddingMemoryVerse(false)
      return
    }

    if (newMemoryVerse.reference && newMemoryVerse.text) {
      addScriptureMemoryVerse({
        reference: newMemoryVerse.reference,
        text: newMemoryVerse.text,
        revealed: false,
        mastery: 'learning',
      })
      setNewMemoryVerse({ reference: '', text: '' })
      setIsAddingMemoryVerse(false)
      showToast('success', 'Memory verse added')
    }
  }





  const handleEditMemoryVerse = () => {
    if (editingMemoryVerse && editingMemoryVerse.reference && editingMemoryVerse.text) {
      updateScriptureMemoryVerse(editingMemoryVerse.id, {
        reference: editingMemoryVerse.reference,
        text: editingMemoryVerse.text,
      })
      setEditingMemoryVerse(null)
      showToast('success', 'Memory verse updated')
    }
  }

  const handleDeleteMemoryVerse = (id: string) => {
    setDeleteMemoryConfirm({ isOpen: true, id })
  }

  const confirmDeleteMemoryVerse = () => {
    if (deleteMemoryConfirm.id) {
      deleteScriptureMemoryVerse(deleteMemoryConfirm.id)
      setDeleteMemoryConfirm({ isOpen: false, id: null })
      showToast('success', 'Memory verse deleted')
    }
  }

  const toggleReveal = (id: string) => {
    updateScriptureMemoryVerse(id, { revealed: true })
  }

  const toggleCardVisibility = (id: string) => {
    setHiddenCards(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }

  return (
    <div className="p-4 space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl font-semibold">Sanctuary</h1>
          <button
            onClick={() => setManageCardsOpen(true)}
            className={`p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
            title="Manage Cards"
          >
            <SettingsIcon size={18} />
          </button>
        </div>
        <p className={`text-sm ${mutedColor}`}>Your daily spiritual home</p>
      </div>

      <div className={`${bgColor} rounded-2xl p-5 border ${borderColor}`}>
        <div className="flex items-center justify-between mb-3">
          <button onClick={prevCard} className={`p-1 rounded-full ${mutedColor} hover:opacity-70`} disabled={visibleCards.length <= 1}>
            <ChevronLeft size={20} />
          </button>
          <div className="flex gap-1">
            {visibleCards.map((_, index) => (
              <button
                key={visibleCards[index].id}
                onClick={() => {
                  setIsAnimating(true)
                  setTimeout(() => {
                    setActiveCard(index)
                    setIsAnimating(false)
                  }, 200)
                }}
                className={`w-2 h-2 rounded-full transition-all ${
                  index === activeCard ? goldColor : 'bg-current opacity-30'
                }`}
              />
            ))}
          </div>
          <button onClick={nextCard} className={`p-1 rounded-full ${mutedColor} hover:opacity-70`} disabled={visibleCards.length <= 1}>
            <ChevronRight size={20} />
          </button>
        </div>

        <div
          className={`transition-opacity duration-200 ${isAnimating ? 'opacity-0' : 'opacity-100'}`}
        >
          <h2 className={`font-display text-lg font-semibold mb-1 ${goldColor}`}>
            {visibleCards[activeCard].title}
          </h2>
          <p className={`text-xs font-medium mb-2 ${mutedColor}`}>
            {visibleCards[activeCard].scripture}
          </p>
          <p className="text-sm italic mb-2 font-display">
            {visibleCards[activeCard].verses}
          </p>
          <p className={`text-sm ${mutedColor}`}>{visibleCards[activeCard].description}</p>
        </div>
      </div>

      <div
        className={`rounded-2xl p-5 border-2 ${theme === 'night' ? 'border-night-gold/30' : 'border-day-gold/30'} ${inputBg}`}
      >
        <p className={`text-sm text-center ${goldColor} font-medium`}>
          One day I will stand before the Judgment Seat of Christ
        </p>
        <p className={`text-xs text-center mt-1 ${mutedColor}`}>
          {formatDate(new Date())}
        </p>
      </div>

      {/* Welcome-back banner when starting fresh */}
      {dailyVitals.prayerCount === 0 && dailyVitals.bibleStudy === false && todayDeeds === 0 && dailyVitals.purityStreak === 0 && (
        <div className={`rounded-2xl p-4 border ${borderColor} ${bgColor}`}>
          <p className={`text-sm text-center ${textColor}`}>
            Welcome back. You don't have to catch up on missed days—start with one chapter and one honest prayer.
          </p>
        </div>
      )}

      <div className="space-y-4">
        <h3 className={`font-display text-lg font-semibold ${goldColor}`}>Today's Spiritual Vitals</h3>
        <div className="vitals-grid">
          <ProgressRing
            progress={dailyVitals.prayerCount}
            max={2}
            label="Prayer"
            onTap={incrementPrayerCount}
            color={theme === 'night' ? '#E2B857' : '#C59B27'}
          />
          <ProgressRing
            progress={dailyVitals.bibleStudy ? 1 : 0}
            max={1}
            label="Bible Study"
            onTap={toggleBibleStudy}
            color={theme === 'night' ? '#E2B857' : '#C59B27'}
          />
          <ProgressRing
            progress={todayDeeds}
            max={3}
            label="Good Deeds"
            onTap={() => {}}
            color={theme === 'night' ? '#E2B857' : '#C59B27'}
          />
          <ProgressRing
            progress={dailyVitals.purityStreak}
            max={dailyVitals.purityStreak + 1 || 1}
            label="Purity Streak"
            onTap={incrementPurityStreak}
            color={theme === 'night' ? '#E2B857' : '#C59B27'}
          />
        </div>
      </div>

      <div className="space-y-4">
        <h3 className={`font-display text-lg font-semibold ${goldColor}`}>Quick Actions</h3>
        <div className="flex gap-2">
          <button
            onClick={() => navigateTo('deeds')}
            className={`flex-1 flex items-center justify-center gap-2 p-4 rounded-xl ${bgColor} border ${borderColor} ${mutedColor} hover:opacity-80 transition-opacity`}
          >
            <Plus size={18} />
            <span className="text-sm">Log Deed</span>
          </button>
          <button
            onClick={() => navigateTo('shield')}
            className={`flex-1 flex items-center justify-center gap-2 p-4 rounded-xl ${bgColor} border ${borderColor} ${mutedColor} hover:opacity-80 transition-opacity`}
          >
            <Shield size={18} />
            <span className="text-sm">Shield</span>
          </button>
        </div>
      </div>

      <InstallButton theme={theme} />

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className={`font-display text-lg font-semibold ${goldColor}`}>Scripture Memory</h3>
          <button
            onClick={() => {
              setIsAddingMemoryVerse(true)
              setNewMemoryVerse({ reference: '', text: '' })
            }}
            className={`p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 ${goldColor}`}
          >
            <Plus size={18} />
          </button>
        </div>

        {isAddingMemoryVerse ? (
          <div className={`${bgColor} rounded-xl p-3 border ${borderColor}`}>
            <input
              type="text"
              value={newMemoryVerse.reference}
              onChange={(e) => setNewMemoryVerse({ ...newMemoryVerse, reference: e.target.value })}
              placeholder="Scripture reference (e.g., John 3:16)..."
              className={`w-full p-2 text-sm ${inputBg} border ${borderColor} rounded-lg mb-2`}
            />
            <textarea
              value={newMemoryVerse.text}
              onChange={(e) => setNewMemoryVerse({ ...newMemoryVerse, text: e.target.value })}
              placeholder="Verse text..."
              className={`w-full h-20 p-2 text-sm ${inputBg} border ${borderColor} rounded-lg mb-2 resize-none`}
            />
            <div className="flex gap-2">
              <button
                onClick={handleAddMemoryVerse}
                disabled={!newMemoryVerse.reference || !newMemoryVerse.text}
                className={`flex-1 p-2 text-sm bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                Add
              </button>
              <button
                onClick={() => {
                  setIsAddingMemoryVerse(false)
                  setNewMemoryVerse({ reference: '', text: '' })
                }}
                className={`p-2 text-sm border ${borderColor} rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        <div className="space-y-2">
          {(scriptureMemoryVerses || []).map((verse) => (
            <div
              key={verse.id}
              className={`${bgColor} p-3 rounded-lg border ${borderColor}`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex-1">
                  <p className={`text-sm font-medium ${goldColor}`}>{verse.reference}</p>
                  <div className={`flex items-center gap-2 mt-1`}>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${verse.mastery === 'anchored' ? 'bg-green-500/20 text-green-600 dark:text-green-400' : 'bg-night-gold/20 dark:bg-night-gold/20 bg-day-gold/20 text-night-gold dark:text-night-gold text-day-gold'}`}>
                      {verse.mastery === 'anchored' ? 'Anchored' : 'Learning'}
                    </span>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => toggleScriptureMemoryMastery(verse.id)}
                    className={`p-1 rounded ${verse.mastery === 'anchored' ? goldColor : mutedColor}`}
                    title="Toggle mastery"
                  >
                    <BookOpen size={14} />
                  </button>
                  <button
                    onClick={() => setEditingMemoryVerse({ id: verse.id, reference: verse.reference, text: verse.text })}
                    className={`p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
                  >
                    <Edit size={16} />
                  </button>
                  <button
                    onClick={() => handleDeleteMemoryVerse(verse.id)}
                    className={`p-1 rounded hover:bg-red-500/10 text-red-500`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <button
                onClick={() => toggleReveal(verse.id)}
                className={`w-full text-left p-2 rounded-lg ${inputBg} ${borderColor} transition-colors`}
              >
                {verse.revealed ? (
                  <p className="text-sm italic">{verse.text}</p>
                ) : (
                  <p className={`text-sm ${mutedColor}`}>Tap to reveal verse</p>
                )}
              </button>
            </div>
          ))}
        </div>

        {(scriptureMemoryVerses || []).length === 0 && (
          <p className={`text-sm text-center py-4 ${mutedColor}`}>No memory verses yet. Tap + to add one.</p>
        )}
      </div>

      {editingMemoryVerse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className={`${bgColor} ${textColor} w-full max-w-md rounded-lg shadow-xl p-6`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className={`font-display text-lg font-semibold ${goldColor}`}>Edit Memory Verse</h2>
              <button onClick={() => setEditingMemoryVerse(null)} className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                value={editingMemoryVerse.reference}
                onChange={(e) => setEditingMemoryVerse({ ...editingMemoryVerse, reference: e.target.value })}
                placeholder="Scripture reference..."
                className={`w-full p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
              />
              <textarea
                value={editingMemoryVerse.text}
                onChange={(e) => setEditingMemoryVerse({ ...editingMemoryVerse, text: e.target.value })}
                placeholder="Verse text..."
                className={`w-full h-20 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleEditMemoryVerse}
                  className="flex-1 p-3 bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity"
                >
                  Save
                </button>
                <button
                  onClick={() => setEditingMemoryVerse(null)}
                  className={`p-3 border ${borderColor} rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteMemoryConfirm.isOpen}
        onClose={() => setDeleteMemoryConfirm({ isOpen: false, id: null })}
        onConfirm={confirmDeleteMemoryVerse}
        title="Delete Memory Verse"
        message="Are you sure you want to delete this memory verse?"
        confirmText="Delete"
        variant="danger"
        theme={theme}
      />

      {manageCardsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className={`${bgColor} ${textColor} w-full max-w-md rounded-lg shadow-xl p-6 max-h-[80vh] flex flex-col`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className={`font-display text-lg font-semibold ${goldColor}`}>Manage Encouragement Cards</h2>
              <button onClick={() => setManageCardsOpen(false)} className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-4 flex-1 overflow-y-auto">
              <div className="space-y-3">
                <h3 className={`text-sm font-medium ${mutedColor}`}>Add New Card</h3>
                <input
                  type="text"
                  value={newCard.title}
                  onChange={(e) => setNewCard({ ...newCard, title: e.target.value })}
                  placeholder="Card title..."
                  className={`w-full p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                />
                <input
                  type="text"
                  value={newCard.scripture}
                  onChange={(e) => setNewCard({ ...newCard, scripture: e.target.value })}
                  placeholder="Scripture reference (e.g., Psalm 23:1)..."
                  className={`w-full p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                />
                <textarea
                  value={newCard.verses}
                  onChange={(e) => setNewCard({ ...newCard, verses: e.target.value })}
                  placeholder="Bible verses (one per line)..."
                  className={`w-full h-20 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
                />
                <textarea
                  value={newCard.description}
                  onChange={(e) => setNewCard({ ...newCard, description: e.target.value })}
                  placeholder="Description..."
                  className={`w-full h-16 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
                />
                <button
                  onClick={handleAddCard}
                  disabled={!newCard.title || !newCard.scripture || !newCard.description}
                  className="w-full p-3 bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Add Card
                </button>
              </div>
              <div className="space-y-2">
                <h3 className={`text-sm font-medium ${mutedColor}`}>Your Cards</h3>
                {carouselCards.map((card) => (
                  <div key={card.id} className={`flex items-center justify-between p-3 ${inputBg} rounded-lg border ${borderColor}`}>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{card.title}</p>
                      <p className={`text-xs ${mutedColor} truncate`}>{card.scripture}</p>
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => toggleCardVisibility(card.id)}
                        className={`p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
                        title={hiddenCards.has(card.id) ? 'Show' : 'Hide'}
                      >
                        {hiddenCards.has(card.id) ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                      <button
                        onClick={() => {
                          setEditCard({ isOpen: true, card })
                          setNewCard({
                            title: card.title,
                            scripture: card.scripture,
                            verses: card.verses,
                            description: card.description,
                          })
                        }}
                        className={`p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        onClick={() => setDeleteConfirm({ isOpen: true, id: card.id })}
                        className={`p-1 rounded hover:bg-red-500/10 text-red-500`}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {editCard.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className={`${bgColor} ${textColor} w-full max-w-md rounded-lg shadow-xl p-6`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className={`font-display text-lg font-semibold ${goldColor}`}>Edit Card</h2>
              <button onClick={() => setEditCard({ isOpen: false, card: null })} className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                value={newCard.title}
                onChange={(e) => setNewCard({ ...newCard, title: e.target.value })}
                placeholder="Card title..."
                className={`w-full p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
              />
              <input
                type="text"
                value={newCard.scripture}
                onChange={(e) => setNewCard({ ...newCard, scripture: e.target.value })}
                placeholder="Scripture reference..."
                className={`w-full p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
              />
              <textarea
                value={newCard.verses}
                onChange={(e) => setNewCard({ ...newCard, verses: e.target.value })}
                placeholder="Bible verses (one per line)..."
                className={`w-full h-20 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
              />
              <textarea
                value={newCard.description}
                onChange={(e) => setNewCard({ ...newCard, description: e.target.value })}
                placeholder="Description..."
                className={`w-full h-16 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleEditCard}
                  className="flex-1 p-3 bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity"
                >
                  Save
                </button>
                <button
                  onClick={() => setEditCard({ isOpen: false, card: null })}
                  className={`p-3 border ${borderColor} rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, id: null })}
        onConfirm={handleDeleteCard}
        title="Delete Card"
        message="Are you sure you want to delete this encouragement card? This cannot be undone."
        confirmText="Delete"
        variant="danger"
        theme={theme}
      />
    </div>
  )
}

export default Sanctuary
