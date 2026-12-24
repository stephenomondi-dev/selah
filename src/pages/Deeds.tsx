import React, { useState } from 'react'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import type { DeedCategory } from '../types'
import { Plus, Trash2, RefreshCw, Heart, CheckCircle, X, Sparkles, Edit, Settings as SettingsIcon } from 'lucide-react'
import ConfirmModal from '../components/ConfirmModal'

const deedCategories: DeedCategory[] = [
  'Kindness to Others',
  'Secret Charity',
  'Forgiveness',
  'Self-Control',
  'Worship',
]

const CleanSlateModal: React.FC<{
  isOpen: boolean
  onClose: () => void
  onSubmit: (burden: string) => void
  theme: 'night' | 'day'
}> = ({ isOpen, onClose, onSubmit, theme }) => {
  const [burden, setBurden] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const textColor = theme === 'night' ? 'text-night-text' : 'text-day-ink'
  const inputBg = theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'
  const borderColor = theme === 'night' ? 'border-night-muted/30' : 'border-day-sage/30'
  const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'

  if (!isOpen) return null

  const handleSubmit = () => {
    if (burden.trim()) {
      onSubmit(burden)
      setSubmitted(true)
      setTimeout(() => {
        setSubmitted(false)
        setBurden('')
        onClose()
      }, 2000)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className={`w-full max-w-md ${bgColor} ${textColor} rounded-lg shadow-xl p-6`}>
        {submitted ? (
          <div className="text-center py-8">
            <div className="flex justify-center mb-4">
              <CheckCircle size={64} className="text-green-500" />
            </div>
            <h2 className={`font-display text-2xl font-semibold mb-2 ${goldColor}`}>
              Burden Lifted
            </h2>
            <p className="text-sm opacity-70">
              If we confess our sins, He is faithful and just to forgive us our sins.
            </p>
            <p className="text-xs mt-2 opacity-50 italic">1 John 1:9</p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-semibold">Clean Slate Reset</h2>
              <button onClick={onClose} className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-4">
              <p className="text-sm opacity-70">
                Write down any mistake, burden, or intrusive thought. Remember: intrusive thoughts (temptation) are not sins unless acted upon.
              </p>
              <textarea
                value={burden}
                onChange={(e) => setBurden(e.target.value)}
                placeholder="Write your burden here..."
                className={`w-full h-32 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
              />
              <button
                onClick={handleSubmit}
                disabled={!burden.trim()}
                className="w-full p-3 bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Claim 1 John 1:9
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

const Deeds: React.FC = () => {
  const { theme, goodDeeds, addGoodDeed, updateGoodDeed, deleteGoodDeed, getTodayDeedsCount, addCleanSlateRecord, deedIdeas, addDeedIdea, updateDeedIdea, deleteDeedIdea } = useApp()
  const { showToast } = useToast()
  const [showForm, setShowForm] = useState(false)
  const [currentDeed, setCurrentDeed] = useState('')
  const [filter, setFilter] = useState<DeedCategory | 'all'>('all')
  const [cleanSlateOpen, setCleanSlateOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean; id: string | null; type: 'deed' | 'idea' }>({ isOpen: false, id: null, type: 'deed' })
  const [editDeed, setEditDeed] = useState<{ isOpen: boolean; deed: any }>({ isOpen: false, deed: null })
  const [manageIdeasOpen, setManageIdeasOpen] = useState(false)
  const [newIdea, setNewIdea] = useState('')

  const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'
  const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'
  const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
  const inputBg = theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'
  const textColor = theme === 'night' ? 'text-night-text' : 'text-day-ink'

  const [formState, setFormState] = useState({
    description: '',
    note: '',
    category: deedCategories[0],
  })

  const todayDeeds = getTodayDeedsCount()

  const handleAddDeed = () => {
    if (formState.description.trim()) {
      addGoodDeed({
        description: formState.description,
        note: formState.note || undefined,
        category: formState.category,
      })
      setFormState({ description: '', note: '', category: deedCategories[0] })
      setShowForm(false)
    }
  }

  const handleGenerateDeed = () => {
    if (deedIdeas.length === 0) return
    const randomIndex = Math.floor(Math.random() * deedIdeas.length)
    setCurrentDeed(deedIdeas[randomIndex].title)
  }

  const handleDoAndLog = () => {
    if (currentDeed) {
      addGoodDeed({
        description: currentDeed,
        category: 'Kindness to Others',
      })
      setCurrentDeed('')
      showToast('success', 'Good deed logged')
    }
  }

  const handleDeleteDeed = (id: string) => {
    setDeleteConfirm({ isOpen: true, id, type: 'deed' })
  }

  const confirmDeleteDeed = () => {
    if (deleteConfirm.id) {
      deleteGoodDeed(deleteConfirm.id)
      showToast('success', 'Good deed deleted')
    }
    setDeleteConfirm({ isOpen: false, id: null, type: 'deed' })
  }

  const handleEditDeed = (deed: any) => {
    setEditDeed({ isOpen: true, deed })
  }

  const handleSaveEditedDeed = () => {
    if (editDeed.deed) {
      updateGoodDeed(editDeed.deed.id, {
        description: editDeed.deed.description,
        note: editDeed.deed.note,
        category: editDeed.deed.category,
      })
      setEditDeed({ isOpen: false, deed: null })
      showToast('success', 'Good deed updated')
    }
  }

  const handleAddCustomIdea = () => {
    if (newIdea.trim()) {
      addDeedIdea({ title: newIdea.trim(), category: deedCategories[0] })
      setNewIdea('')
      showToast('success', 'Deed idea added')
    }
  }

  const handleDeleteIdea = (id: string) => {
    setDeleteConfirm({ isOpen: true, id, type: 'idea' })
  }

  const confirmDeleteIdea = () => {
    if (deleteConfirm.id) {
      deleteDeedIdea(deleteConfirm.id)
      showToast('success', 'Deed idea deleted')
    }
    setDeleteConfirm({ isOpen: false, id: null, type: 'idea' })
  }

  const handleEditIdea = (idea: any) => {
    const newTitle = prompt('Edit this deed idea:', idea.title)
    if (newTitle !== null && newTitle.trim()) {
      updateDeedIdea(idea.id, { title: newTitle.trim() })
      showToast('success', 'Deed idea updated')
    }
  }

  const handleCleanSlate = (burden: string) => {
    addCleanSlateRecord(burden)
    showToast('success', 'Burden lifted - Clean Slate recorded')
  }

  const filteredDeeds = filter === 'all'
    ? goodDeeds
    : goodDeeds.filter((deed) => deed.category === filter)

  const formatDate = (timestamp: string): string => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="p-4 space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold">Book of Deeds</h1>
        <p className={`text-sm ${mutedColor}`}>Store up treasure in heaven</p>
      </div>

      <div className={`${bgColor} rounded-xl p-4 border ${borderColor}`}>
        <p className={`text-xs font-medium mb-1 ${mutedColor}`}>Matthew 6:19-20</p>
        <p className="text-sm italic font-display">
          Lay up for yourselves treasures in heaven
        </p>
        <div className="flex gap-6 mt-3">
          <div>
            <span className={`text-2xl font-semibold ${goldColor}`}>{goodDeeds.length}</span>
            <p className={`text-xs ${mutedColor}`}>Total Deeds</p>
          </div>
          <div>
            <span className={`text-2xl font-semibold ${goldColor}`}>{todayDeeds}</span>
            <p className={`text-xs ${mutedColor}`}>Today</p>
          </div>
        </div>
      </div>

      {showForm && (
        <div className={`${bgColor} rounded-xl p-4 border ${borderColor}`}>
          <h3 className={`font-display text-lg font-semibold mb-3 ${goldColor}`}>Log a Good Deed</h3>
          <div className="space-y-3">
            <input
              type="text"
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              placeholder="Describe your good deed..."
              className={`w-full p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
            />
            <textarea
              value={formState.note}
              onChange={(e) => setFormState({ ...formState, note: e.target.value })}
              placeholder="Optional note..."
              className={`w-full h-20 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
            />
            <select
              value={formState.category}
              onChange={(e) => setFormState({ ...formState, category: e.target.value as DeedCategory })}
              className={`w-full p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
            >
              {deedCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                onClick={handleAddDeed}
                disabled={!formState.description.trim()}
                className="flex-1 p-3 bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Save Deed
              </button>
              <button
                onClick={() => setShowForm(false)}
                className={`p-3 border ${borderColor} rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {!showForm && (
        <button
          onClick={() => setShowForm(true)}
          className={`w-full flex items-center justify-center gap-2 p-3 rounded-lg ${bgColor} border ${borderColor} ${goldColor} hover:opacity-80 transition-opacity`}
        >
          <Plus size={18} />
          <span className="text-sm font-medium">Log a Good Deed</span>
        </button>
      )}

      <div className={`${bgColor} rounded-xl p-4 border ${borderColor}`}>
        <div className="flex items-center justify-between mb-3">
          <h3 className={`font-display text-lg font-semibold ${goldColor}`}>Random Good Deed</h3>
          <button
            onClick={() => setManageIdeasOpen(true)}
            className={`p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
            title="Manage Ideas"
          >
            <SettingsIcon size={16} />
          </button>
        </div>
        <button
          onClick={handleGenerateDeed}
          disabled={deedIdeas.length === 0}
          className={`w-full flex items-center justify-center gap-2 p-3 rounded-lg ${inputBg} border ${borderColor} ${mutedColor} hover:opacity-80 transition-opacity mb-3 disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          <RefreshCw size={18} />
          <span className="text-sm">Generate Idea</span>
        </button>
        {currentDeed && (
          <div className="space-y-3">
            <p className={`text-sm p-3 ${inputBg} rounded-lg`}>
              {currentDeed}
            </p>
            <button
              onClick={handleDoAndLog}
              className={`w-full flex items-center justify-center gap-2 p-3 rounded-lg bg-night-gold dark:bg-night-gold bg-day-gold text-white hover:opacity-90 transition-opacity`}
            >
              <Sparkles size={18} />
              <span className="text-sm font-medium">Do & Log This</span>
            </button>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className={`font-display text-lg font-semibold ${goldColor}`}>Book of Remembrance</h3>
          <p className={`text-xs ${mutedColor}`}>Malachi 3:16</p>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1 rounded-full text-xs whitespace-nowrap ${
              filter === 'all'
                ? 'bg-night-gold dark:bg-night-gold bg-day-gold text-white'
                : `${inputBg} border ${borderColor} ${mutedColor}`
            }`}
          >
            All
          </button>
          {deedCategories.map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-3 py-1 rounded-full text-xs whitespace-nowrap ${
                filter === cat
                  ? 'bg-night-gold dark:bg-night-gold bg-day-gold text-white'
                  : `${inputBg} border ${borderColor} ${mutedColor}`
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {filteredDeeds.length === 0 ? (
            <p className={`text-sm text-center py-4 ${mutedColor}`}>No deeds recorded yet</p>
          ) : (
            filteredDeeds.map((deed) => (
              <div
                key={deed.id}
                className={`${bgColor} p-3 rounded-lg border ${borderColor}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{deed.description}</p>
                    {deed.note && (
                      <p className={`text-xs mt-1 ${mutedColor}`}>{deed.note}</p>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${inputBg} ${mutedColor}`}>
                        {deed.category}
                      </span>
                      <span className={`text-xs ${mutedColor}`}>{formatDate(deed.timestamp)}</span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => handleEditDeed(deed)}
                      className={`p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
                    >
                      <Edit size={16} />
                    </button>
                    <button
                      onClick={() => handleDeleteDeed(deed.id)}
                      className={`p-1 rounded hover:bg-red-500/10 text-red-500`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className={`${bgColor} rounded-xl p-4 border ${borderColor}`}>
        <h3 className={`font-display text-lg font-semibold mb-2 ${goldColor}`}>Repentance & Clean Slate</h3>
        <p className={`text-xs mb-3 ${mutedColor}`}>1 John 1:9</p>
        <button
          onClick={() => setCleanSlateOpen(true)}
          className={`w-full flex items-center justify-center gap-2 p-3 rounded-lg ${inputBg} border ${borderColor} ${goldColor} hover:opacity-80 transition-opacity`}
        >
          <Heart size={18} />
          <span className="text-sm font-medium">Clean Slate Reset</span>
        </button>
      </div>

      <CleanSlateModal
        isOpen={cleanSlateOpen}
        onClose={() => setCleanSlateOpen(false)}
        onSubmit={handleCleanSlate}
        theme={theme}
      />

      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, id: null, type: 'deed' })}
        onConfirm={deleteConfirm.type === 'deed' ? confirmDeleteDeed : confirmDeleteIdea}
        title={deleteConfirm.type === 'deed' ? 'Delete Deed' : 'Delete Idea'}
        message={deleteConfirm.type === 'deed' ? 'Are you sure you want to delete this deed? This cannot be undone.' : 'Are you sure you want to delete this deed idea?'}
        confirmText="Delete"
        variant="danger"
        theme={theme}
      />

      {editDeed.isOpen && editDeed.deed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className={`${bgColor} ${textColor} w-full max-w-md rounded-lg shadow-xl p-6`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className={`font-display text-lg font-semibold ${goldColor}`}>Edit Deed</h2>
              <button onClick={() => setEditDeed({ isOpen: false, deed: null })} className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                value={editDeed.deed.description}
                onChange={(e) => setEditDeed({ ...editDeed, deed: { ...editDeed.deed, description: e.target.value } })}
                placeholder="Deed description..."
                className={`w-full p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
              />
              <textarea
                value={editDeed.deed.note || ''}
                onChange={(e) => setEditDeed({ ...editDeed, deed: { ...editDeed.deed, note: e.target.value } })}
                placeholder="Optional note..."
                className={`w-full h-20 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
              />
              <select
                value={editDeed.deed.category}
                onChange={(e) => setEditDeed({ ...editDeed, deed: { ...editDeed.deed, category: e.target.value as DeedCategory } })}
                className={`w-full p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
              >
                {deedCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <button
                  onClick={handleSaveEditedDeed}
                  className="flex-1 p-3 bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity"
                >
                  Save
                </button>
                <button
                  onClick={() => setEditDeed({ isOpen: false, deed: null })}
                  className={`p-3 border ${borderColor} rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {manageIdeasOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className={`${bgColor} ${textColor} w-full max-w-md rounded-lg shadow-xl p-6 max-h-[80vh] flex flex-col`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className={`font-display text-lg font-semibold ${goldColor}`}>Manage Deed Ideas</h2>
              <button onClick={() => setManageIdeasOpen(false)} className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-3 flex-1 overflow-y-auto">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newIdea}
                  onChange={(e) => setNewIdea(e.target.value)}
                  placeholder="Add new idea..."
                  className={`flex-1 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                />
                <button
                  onClick={handleAddCustomIdea}
                  disabled={!newIdea.trim()}
                  className="p-3 bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Plus size={18} />
                </button>
              </div>
              {deedIdeas.map((idea) => (
                <div key={idea.id} className={`flex items-center justify-between p-3 ${inputBg} rounded-lg border ${borderColor}`}>
                  <p className="text-sm flex-1">{idea.title}</p>
                  <div className="flex gap-1">
                    <button
                      onClick={() => handleEditIdea(idea)}
                      className={`p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 ${mutedColor}`}
                    >
                      <Edit size={16} />
                    </button>
                    {!idea.isDefault && (
                      <button
                        onClick={() => handleDeleteIdea(idea.id)}
                        className={`p-1 rounded hover:bg-red-500/10 text-red-500`}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Deeds
