import React, { useState, useRef, useEffect } from 'react'
import { X, Download, Upload, Trash2, RotateCcw, Key, Database, Sparkles, AlertTriangle, RefreshCw, Calendar, Bell, Loader2, Check } from 'lucide-react'
import { useApp } from '../context/AppContext'
import ConfirmModal from './ConfirmModal'

interface SettingsModalProps {
  isOpen: boolean
  onClose: () => void
}

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const { exportData, importData, resetData, theme, groqSettings, setGroqSettings, sabbathSettings, setSabbathSettings, toggleSabbathMode } = useApp()
  const [importText, setImportText] = useState('')
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [apiKey, setApiKey] = useState(groqSettings.apiKey)
  const [model, setModel] = useState(groqSettings.model)
  const [showConfirm, setShowConfirm] = useState(false)
  const [confirmAction, setConfirmAction] = useState<'clear' | 'reset' | null>(null)
  const [activeTab, setActiveTab] = useState<'backup' | 'ai' | 'sabbath' | 'danger'>('backup')
  const [availableModels, setAvailableModels] = useState<string[]>([])
  const [isFetchingModels, setIsFetchingModels] = useState(false)
  const [sabbathEnabled, setSabbathEnabled] = useState(sabbathSettings?.enabled || false)
  const [fridayHour, setFridayHour] = useState(sabbathSettings?.fridaySunsetHour || 18)
  const [fridayMinute, setFridayMinute] = useState(sabbathSettings?.fridaySunsetMinute || 0)
  const [saturdayHour, setSaturdayHour] = useState(sabbathSettings?.saturdaySundownHour || 21)
  const [saturdayMinute, setSaturdayMinute] = useState(sabbathSettings?.saturdaySundownMinute || 0)
  const [isExporting, setIsExporting] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [isSavingGroq, setIsSavingGroq] = useState(false)
  const [isClearingGroq, setIsClearingGroq] = useState(false)
  const [isSavingSabbath, setIsSavingSabbath] = useState(false)
  const [exported, setExported] = useState(false)
  const [imported, setImported] = useState(false)
  const [savedGroq, setSavedGroq] = useState(false)
  const [clearedGroq, setClearedGroq] = useState(false)
  const [savedSabbath, setSavedSabbath] = useState(false)

  const hasUnsavedSabbathChanges = sabbathEnabled !== (sabbathSettings?.enabled || false) ||
    fridayHour !== (sabbathSettings?.fridaySunsetHour || 18) ||
    fridayMinute !== (sabbathSettings?.fridaySunsetMinute || 0) ||
    saturdayHour !== (sabbathSettings?.saturdaySundownHour || 21) ||
    saturdayMinute !== (sabbathSettings?.saturdaySundownMinute || 0)

  const bgColor = theme === 'night' ? 'bg-night-surface' : 'bg-day-surface'
  const borderColor = theme === 'night' ? 'border-night-muted/20' : 'border-day-sage/20'
  const textColor = theme === 'night' ? 'text-night-text' : 'text-day-ink'
  const mutedColor = theme === 'night' ? 'text-night-muted' : 'text-day-sage'
  const inputBg = theme === 'night' ? 'bg-night-bg' : 'bg-day-bg'
  const goldColor = theme === 'night' ? 'text-night-gold' : 'text-day-gold'

  useEffect(() => {
    setApiKey(groqSettings.apiKey)
    setModel(groqSettings.model)
    setSabbathEnabled(sabbathSettings?.enabled || false)
    setFridayHour(sabbathSettings?.fridaySunsetHour || 18)
    setFridayMinute(sabbathSettings?.fridaySunsetMinute || 0)
    setSaturdayHour(sabbathSettings?.saturdaySundownHour || 21)
    setSaturdayMinute(sabbathSettings?.saturdaySundownMinute || 0)
  }, [groqSettings, sabbathSettings])

  if (!isOpen) return null

  const handleExport = () => {
    setIsExporting(true)
    setTimeout(() => {
      const data = exportData()
      const blob = new Blob([data], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `selah-backup-${new Date().toISOString().split('T')[0]}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setIsExporting(false)
      setExported(true)
      setTimeout(() => setExported(false), 1800)
    }, 500)
  }

  const handleImport = () => {
    if (!importText.trim()) {
      setMessage({ type: 'error', text: 'Please paste JSON data or select a file' })
      return
    }
    setIsImporting(true)
    setTimeout(() => {
      const success = importData(importText)
      setIsImporting(false)
      if (success) {
        setImported(true)
        setImportText('')
        setTimeout(() => setImported(false), 1800)
      } else {
        setMessage({ type: 'error', text: 'Invalid JSON format or data structure' })
      }
    }, 500)
  }

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (event) => {
        const content = event.target?.result as string
        setImportText(content)
      }
      reader.readAsText(file)
    }
  }

  const handleClearData = () => {
    setConfirmAction('clear')
    setShowConfirm(true)
  }

  const handleResetToDefaults = () => {
    setConfirmAction('reset')
    setShowConfirm(true)
  }

  const handleConfirmClear = () => {
    localStorage.removeItem('selah_app_data')
    window.location.reload()
  }

  const handleConfirmReset = () => {
    resetData()
    setMessage({ type: 'success', text: 'Reset to default data successfully' })
    setTimeout(() => setMessage(null), 1800)
  }

  const handleSaveGroqSettings = () => {
    setIsSavingGroq(true)
    setTimeout(() => {
      setGroqSettings({ apiKey, model })
      setIsSavingGroq(false)
      setSavedGroq(true)
      setTimeout(() => setSavedGroq(false), 1800)
    }, 500)
  }

  const handleClearGroqSettings = () => {
    setIsClearingGroq(true)
    setTimeout(() => {
      setApiKey('')
      setGroqSettings({ apiKey: '', model: 'openai/gpt-oss-20b' })
      setIsClearingGroq(false)
      setClearedGroq(true)
      setTimeout(() => setClearedGroq(false), 1800)
    }, 500)
  }

  const handleSaveSabbathSettings = () => {
    setIsSavingSabbath(true)
    setTimeout(() => {
      setSabbathSettings({ enabled: sabbathEnabled, fridaySunsetHour: fridayHour, fridaySunsetMinute: fridayMinute, saturdaySundownHour: saturdayHour, saturdaySundownMinute: saturdayMinute })
      setIsSavingSabbath(false)
      setSavedSabbath(true)
      setTimeout(() => setSavedSabbath(false), 1800)
    }, 500)
  }

  const handleFetchModels = async () => {
    if (!apiKey.trim()) {
      setMessage({ type: 'error', text: 'Please enter your API key first' })
      setTimeout(() => setMessage(null), 3000)
      return
    }

    setIsFetchingModels(true)
    try {
      const response = await fetch('https://api.groq.com/openai/v1/models', {
        headers: {
          'Authorization': `Bearer ${apiKey.trim()}`,
        },
      })

      if (!response.ok) {
        throw new Error(`Failed to fetch models: ${response.status}`)
      }

      const data = await response.json()
      const models = data.data?.map((m: any) => m.id) || []
      setAvailableModels(models)
      setMessage({ type: 'success', text: `Found ${models.length} available models` })
      setTimeout(() => setMessage(null), 3000)
    } catch (error) {
      console.error('Failed to fetch models:', error)
      setMessage({ type: 'error', text: 'Failed to fetch models. Check your API key.' })
      setTimeout(() => setMessage(null), 3000)
    } finally {
      setIsFetchingModels(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className={`w-full max-w-[420px] ${bgColor} ${textColor} rounded-3xl shadow-xl flex flex-col overflow-hidden max-h-[88dvh]`}>
        <div className={`flex items-center justify-between p-4 border-b ${borderColor} shrink-0`}>
          <h2 className="font-display text-xl font-semibold">Settings</h2>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex shrink-0 border-b border-b-[color:var(--tw-border-opacity)] border-night-muted/20 dark:border-night-muted/20 border-day-sage/20">
          <button
            onClick={() => setActiveTab('backup')}
            className={`flex-1 p-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'backup'
                ? `border-night-gold dark:border-night-gold border-day-gold ${goldColor}`
                : `border-transparent ${mutedColor} hover:text-night-text dark:hover:text-night-text hover:text-day-ink`
            }`}
          >
            <Database size={16} className="inline mr-1" />
            Backup
          </button>
          <button
            onClick={() => setActiveTab('ai')}
            className={`flex-1 p-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'ai'
                ? `border-night-gold dark:border-night-gold border-day-gold ${goldColor}`
                : `border-transparent ${mutedColor} hover:text-night-text dark:hover:text-night-text hover:text-day-ink`
            }`}
          >
            <Sparkles size={16} className="inline mr-1" />
            AI (Groq)
          </button>
          <button
            onClick={() => setActiveTab('sabbath')}
            className={`flex-1 p-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'sabbath'
                ? `border-night-gold dark:border-night-gold border-day-gold ${goldColor}`
                : `border-transparent ${mutedColor} hover:text-night-text dark:hover:text-night-text hover:text-day-ink`
            }`}
          >
            <Calendar size={16} className="inline mr-1" />
            Sabbath
          </button>
          <button
            onClick={() => setActiveTab('danger')}
            className={`flex-1 p-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'danger'
                ? 'border-red-500 text-red-500'
                : `border-transparent ${mutedColor} hover:text-red-500`
            }`}
          >
            <AlertTriangle size={16} className="inline mr-1" />
            Danger
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 pb-8 space-y-3">
          {message && (
            <div
              className={`p-3 rounded-lg text-sm ${
                message.type === 'success'
                  ? 'bg-green-500/20 text-green-600 dark:text-green-400'
                  : 'bg-red-500/20 text-red-600 dark:text-red-400'
              }`}
            >
              {message.text}
            </div>
          )}

          {activeTab === 'backup' && (
            <div className="space-y-3">
              <button
                onClick={handleExport}
                disabled={isExporting}
                className="w-full flex items-center justify-center gap-2 p-3 bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isExporting ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    Exporting...
                  </>
                ) : exported ? (
                  <>
                    <Check size={18} />
                    Exported
                  </>
                ) : (
                  <>
                    <Download size={18} />
                    Export Data
                  </>
                )}
              </button>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileImport}
                accept=".json"
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className={`w-full flex items-center justify-center gap-2 p-3 border ${borderColor} rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors`}
              >
                <Upload size={18} />
                Select Backup File
              </button>
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Or paste JSON data here..."
                className={`w-full h-24 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg resize-none`}
              />
              <button
                onClick={handleImport}
                disabled={!importText.trim() || isImporting}
                className={`w-full p-3 bg-black/5 dark:bg-white/10 border ${borderColor} rounded-lg hover:bg-black/10 dark:hover:bg-white/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {isImporting ? (
                  <>
                    <Loader2 size={18} className="inline animate-spin mr-2" />
                    Importing...
                  </>
                ) : imported ? (
                  <>
                    <Check size={18} className="inline mr-2" />
                    Imported
                  </>
                ) : (
                  'Import Data'
                )}
              </button>

              <button
                onClick={handleResetToDefaults}
                className="w-full flex items-center justify-center gap-2 p-3 border ${borderColor} rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              >
                <RotateCcw size={18} />
                Reset to Default Data
              </button>
            </div>
          )}

          {activeTab === 'ai' && (
            <div className="space-y-3">
              <div>
                <label className={`block text-sm font-medium mb-2 ${mutedColor}`}>Groq API Key</label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Enter your Groq API key..."
                  className={`w-full p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                />
              </div>
              <div>
                <label className={`block text-sm font-medium mb-2 ${mutedColor}`}>Model</label>
                <div className="flex gap-2">
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className={`flex-1 p-3 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                  >
                    {availableModels.length > 0 ? (
                      availableModels.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))
                    ) : (
                      <>
                        <option value="openai/gpt-oss-20b">GPT-OSS 20B (Fast, Low Latency)</option>
                        <option value="openai/gpt-oss-120b">GPT-OSS 120B (Best Reasoning)</option>
                        <option value="qwen/qwen3.8-27b">Qwen 3.8 27B (General Chat)</option>
                      </>
                    )}
                  </select>
                  <button
                    onClick={handleFetchModels}
                    disabled={isFetchingModels || !apiKey.trim()}
                    className={`p-3 border ${borderColor} rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed`}
                    title="Fetch available models"
                  >
                    <RefreshCw size={18} className={isFetchingModels ? 'animate-spin' : ''} />
                  </button>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleSaveGroqSettings}
                  disabled={isSavingGroq}
                  className="flex-1 flex items-center justify-center gap-2 p-3 bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSavingGroq ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Saving...
                    </>
                  ) : savedGroq ? (
                    <>
                      <Check size={18} />
                      Saved
                    </>
                  ) : (
                    <>
                      <Key size={18} />
                      Save
                    </>
                  )}
                </button>
                <button
                  onClick={handleClearGroqSettings}
                  disabled={isClearingGroq}
                  className={`flex-1 flex items-center justify-center gap-2 p-3 border ${borderColor} rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors ${mutedColor} disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isClearingGroq ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Clearing...
                    </>
                  ) : clearedGroq ? (
                    <>
                      <Check size={18} />
                      Cleared
                    </>
                  ) : (
                    'Clear'
                  )}
                </button>
              </div>
              <p className={`text-xs ${mutedColor}`}>
                Your API key is stored locally on your device. Get a free key at <a href="https://console.groq.com" target="_blank" rel="noopener noreferrer" className="underline">console.groq.com</a>
              </p>
            </div>
          )}

          {activeTab === 'sabbath' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className={`text-sm font-medium ${textColor}`}>Sabbath Mode</label>
                <div className="flex items-center gap-2">
                  {hasUnsavedSabbathChanges && (
                    <span className={`text-xs ${goldColor}`}>Unsaved changes</span>
                  )}
                  <button
                    onClick={toggleSabbathMode}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      sabbathEnabled
                        ? `bg-night-gold dark:bg-night-gold bg-day-gold text-white`
                        : `border ${borderColor} ${mutedColor}`
                    }`}
                  >
                    {sabbathEnabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              </div>
              <p className={`text-xs ${mutedColor}`}>
                When enabled, Sabbath mode provides a calmer reflection view with sunset/sundown indicators.
              </p>
              <div className="border-t ${borderColor} pt-3 space-y-3">
                <div>
                  <label className={`block text-sm font-medium mb-2 ${mutedColor}`}>Friday Sunset Time</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="0"
                      max="23"
                      value={fridayHour}
                      onChange={(e) => setFridayHour(parseInt(e.target.value) || 0)}
                      className={`w-20 p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                    />
                    <span className={`text-sm ${textColor} self-center`}>:</span>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={fridayMinute}
                      onChange={(e) => setFridayMinute(parseInt(e.target.value) || 0)}
                      className={`w-20 p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                    />
                  </div>
                </div>
                <div>
                  <label className={`block text-sm font-medium mb-2 ${mutedColor}`}>Saturday Sundown Time</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="0"
                      max="23"
                      value={saturdayHour}
                      onChange={(e) => setSaturdayHour(parseInt(e.target.value) || 0)}
                      className={`w-20 p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                    />
                    <span className={`text-sm ${textColor} self-center`}>:</span>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={saturdayMinute}
                      onChange={(e) => setSaturdayMinute(parseInt(e.target.value) || 0)}
                      className={`w-20 p-2 text-sm ${inputBg} border ${borderColor} rounded-lg`}
                    />
                  </div>
                </div>
                <button
                  onClick={handleSaveSabbathSettings}
                  disabled={isSavingSabbath}
                  className="w-full flex items-center justify-center gap-2 p-3 bg-night-gold dark:bg-night-gold bg-day-gold text-white rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSavingSabbath ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Saving...
                    </>
                  ) : savedSabbath ? (
                    <>
                      <Check size={18} />
                      Saved
                    </>
                  ) : (
                    <>
                      <Calendar size={18} />
                      Save Sabbath Settings
                    </>
                  )}
                </button>
              </div>
              <div className={`p-3 rounded-lg ${inputBg} border ${borderColor}`}>
                <p className={`text-xs ${mutedColor} mb-2`}>
                  <Bell size={12} className="inline mr-1" />
                  <strong>Notification Note:</strong>
                </p>
                <p className={`text-xs ${mutedColor}`}>
                  Web notifications require the app to be open. For scheduled closed-app alerts, build the Capacitor native version which uses Local Notifications.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'danger' && (
            <div className="space-y-3">
              <p className={`text-sm ${mutedColor}`}>
                These actions are destructive and cannot be undone.
              </p>
              <button
                onClick={handleClearData}
                className="w-full flex items-center justify-center gap-2 p-3 border border-red-500/50 text-red-500 rounded-lg hover:bg-red-500/10 transition-colors"
              >
                <Trash2 size={18} />
                Clear All Data
              </button>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={confirmAction === 'clear' ? handleConfirmClear : handleConfirmReset}
        title={confirmAction === 'clear' ? 'Clear All Data' : 'Reset to Default Data'}
        message={confirmAction === 'clear' ? 'Are you sure you want to clear all data? This cannot be undone.' : 'Are you sure you want to reset to default demo data? This will restore default reminders and settings.'}
        confirmText={confirmAction === 'clear' ? 'Clear All' : 'Reset'}
        variant="danger"
        theme={theme}
      />
    </div>
  )
}

export default SettingsModal
