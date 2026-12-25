import React, { createContext, useContext, useState, useEffect } from 'react'
import type { ReactNode } from 'react'
import type { AppData, DailyVitals, GoodDeed, RepentanceRecord, PrayerCheckIn, JournalEntry, Reminder, SabbathPrepItem, CleanSlateRecord, NightlyReckoning, CarouselCard, DeedIdea, PrayerRequest, GroqSettings, ChatMessage, ScriptureMemoryVerse, SabbathSettings } from '../types'
import { getUserStatus, supabase, type UserStatus } from '../lib/supabase'
import { TIERS, isFeatureAvailable, getRequiredTierForFeature, type TierId } from '../config/tiers'

interface AppContextType extends AppData {
  setDailyVitals: (vitals: DailyVitals) => void
  incrementPrayerCount: () => void
  toggleBibleStudy: () => void
  incrementPurityStreak: () => void
  addGoodDeed: (deed: Omit<GoodDeed, 'id' | 'timestamp'>) => void
  updateGoodDeed: (id: string, deed: Partial<GoodDeed>) => void
  deleteGoodDeed: (id: string) => void
  getTodayDeedsCount: () => number
  addRepentanceRecord: (record: Omit<RepentanceRecord, 'id' | 'timestamp'>) => void
  resolveRepentanceRecord: (id: string) => void
  addCleanSlateRecord: (burden: string) => void
  addPrayerCheckIn: (checkIn: Omit<PrayerCheckIn, 'id' | 'timestamp'>) => void
  incrementSilentHeartPrayer: () => void
  resetSilentHeartPrayer: () => void
  toggleSabbathPrepItem: (id: string) => void
  addSabbathPrepItem: (task: string) => void
  updateSabbathPrepItem: (id: string, task: string) => void
  deleteSabbathPrepItem: (id: string) => void
  addJournalEntry: (entry: Omit<JournalEntry, 'id' | 'timestamp'>) => void
  deleteJournalEntry: (id: string) => void
  addNightlyReckoning: (reckoning: Omit<NightlyReckoning, 'id' | 'timestamp'>) => void
  deleteNightlyReckoning: (id: string) => void
  addReminder: (reminder: Omit<Reminder, 'id'>) => void
  updateReminder: (id: string, reminder: Partial<Reminder>) => void
  toggleReminder: (id: string) => void
  deleteReminder: (id: string) => void
  toggleEternityProgress: (stageId: string) => void
  togglePrayerRhythm: (period: 'morning' | 'midday' | 'evening' | 'bedtime') => void
  setTheme: (theme: 'night' | 'day') => void
  exportData: () => string
  importData: (jsonString: string) => boolean
  resetData: () => void
  addCarouselCard: (card: Omit<CarouselCard, 'id'>) => void
  updateCarouselCard: (id: string, card: Partial<CarouselCard>) => void
  deleteCarouselCard: (id: string) => void
  addDeedIdea: (idea: Omit<DeedIdea, 'id'>) => void
  updateDeedIdea: (id: string, idea: Partial<DeedIdea>) => void
  deleteDeedIdea: (id: string) => void
  addPrayerRequest: (request: Omit<PrayerRequest, 'id' | 'timestamp'>) => void
  updatePrayerRequest: (id: string, request: Partial<PrayerRequest>) => void
  deletePrayerRequest: (id: string) => void
  setGroqSettings: (settings: GroqSettings) => void
  addChatMessage: (message: Omit<ChatMessage, 'id' | 'timestamp'>) => void
  clearChatHistory: () => void
  // Action handlers for AI
  logDeed: (deed: Omit<GoodDeed, 'id' | 'timestamp'>) => void
  toggleReminderByTitle: (title: string, enabled: boolean) => void
  markPrayerAnsweredByTitle: (title: string, testimony: string) => void
  // Scripture Memory
  addScriptureMemoryVerse: (verse: Omit<ScriptureMemoryVerse, 'id' | 'timestamp'>) => void
  updateScriptureMemoryVerse: (id: string, verse: Partial<ScriptureMemoryVerse>) => void
  deleteScriptureMemoryVerse: (id: string) => void
  toggleScriptureMemoryMastery: (id: string) => void
  // Sabbath Settings
  setSabbathSettings: (settings: SabbathSettings) => void
  toggleSabbathMode: () => void
  // Tier gating
  userStatus: UserStatus | null
  checkFeatureAccess: (feature: 'scripture_verses' | 'export' | 'deep_ai' | 'priority_support') => { allowed: boolean; reason?: string; requiredTier?: TierId }
  checkTrialExpired: () => boolean
}

const AppContext = createContext<AppContextType | undefined>(undefined)

const STORAGE_KEY = 'selah_app_data'

const getTodayDate = (): string => new Date().toISOString().split('T')[0]

const createInitialState = (): AppData => {
  const defaultCarouselCards: CarouselCard[] = [
    {
      id: 'grace',
      title: 'Grace & Erasure of Sins',
      scripture: '1 John 1:9',
      verses: 'If we confess our sins, He is faithful and just to forgive us our sins and to cleanse us from all unrighteousness.',
      description: 'Sincere repentance completely erases past sins from Heaven\'s record.',
    },
    {
      id: 'strength',
      title: 'Strength in Hardship & Provision',
      scripture: 'Psalm 30:5',
      verses: 'Weeping may endure for a night, but joy comes in the morning. Philippians 4:19: My God shall supply all your need.',
      description: 'Financial strain and tough seasons are temporary tests followed by God\'s breakthrough.',
    },
    {
      id: 'throne',
      title: 'God\'s Unshakable Throne',
      scripture: 'Daniel 7:9',
      verses: 'The Ancient of Days took His seat, His throne was like the fiery flame. Hebrews 4:16: Come boldly to the throne of grace.',
      description: 'God sits on a real, glorious Throne of grace where Jesus intercedes right now.',
    },
  ]

  const defaultDeedIdeas: DeedIdea[] = [
    { id: 'idea-1', title: 'Send an encouraging text to someone', category: 'Kindness to Others', isDefault: true },
    { id: 'idea-2', title: 'Pray silently for a stranger you see', category: 'Kindness to Others', isDefault: true },
    { id: 'idea-3', title: 'Forgive someone who hurt you', category: 'Forgiveness', isDefault: true },
    { id: 'idea-4', title: 'Offer help to a neighbor', category: 'Kindness to Others', isDefault: true },
    { id: 'idea-5', title: 'Leave a kind note for someone', category: 'Kindness to Others', isDefault: true },
    { id: 'idea-6', title: 'Listen without interrupting', category: 'Self-Control', isDefault: true },
    { id: 'idea-7', title: 'Donate unused items to charity', category: 'Secret Charity', isDefault: true },
    { id: 'idea-8', title: 'Volunteer for a small task', category: 'Kindness to Others', isDefault: true },
    { id: 'idea-9', title: 'Share a meal with someone', category: 'Kindness to Others', isDefault: true },
    { id: 'idea-10', title: 'Express gratitude to someone', category: 'Kindness to Others', isDefault: true },
    { id: 'idea-11', title: 'Pray for someone\'s specific need', category: 'Worship', isDefault: true },
    { id: 'idea-12', title: 'Speak words of affirmation', category: 'Kindness to Others', isDefault: true },
    { id: 'idea-13', title: 'Visit someone who is lonely', category: 'Kindness to Others', isDefault: true },
    { id: 'idea-14', title: 'Do a chore without being asked', category: 'Kindness to Others', isDefault: true },
    { id: 'idea-15', title: 'Share a Scripture verse', category: 'Worship', isDefault: true },
    { id: 'idea-16', title: 'Give an anonymous gift', category: 'Secret Charity', isDefault: true },
  ]

  return {
    dailyVitals: {
      prayerCount: 0,
      bibleStudy: false,
      goodDeedsCount: 0,
      purityStreak: 0,
      date: getTodayDate(),
    },
    goodDeeds: [],
    loggedDeeds: [],
    repentanceRecords: [],
    cleanSlateRecords: [],
    prayerCheckIns: [],
    silentHeartPrayerCount: 0,
    sabbathPrepChecklist: [],
    journalEntries: [],
    nightlyReckonings: [],
    reminders: [],
    eternityProgress: [],
    prayerRhythm: {
      morning: false,
      midday: false,
      evening: false,
      bedtime: false,
      todayPrayed: false,
      currentStreak: 0,
      date: getTodayDate(),
    },
    theme: 'night',
    carouselCards: defaultCarouselCards,
    deedIdeas: defaultDeedIdeas,
    prayerRequests: [],
    groqSettings: { model: 'openai/gpt-oss-120b' },
    chatHistory: [],
    scriptureMemoryVerses: [],
    sabbathSettings: {
      enabled: false,
      fridaySunsetHour: 18,
      fridaySunsetMinute: 0,
      saturdaySundownHour: 21,
      saturdaySundownMinute: 0,
    },
  }
}

const generateId = (): string => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AppData>(createInitialState())
  const [isLoaded, setIsLoaded] = useState(false)
  const [userStatus, setUserStatus] = useState<UserStatus | null>(null)

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        const defaultState = createInitialState()

        // Deduplicate reminders by id
        const existingReminderIds = new Set((parsed.reminders ?? []).map((r: Reminder) => r.id))
        const deduplicatedReminders = [
          ...(parsed.reminders ?? []).filter((r: Reminder) => existingReminderIds.has(r.id)),
          ...defaultState.reminders.filter((r) => !existingReminderIds.has(r.id)),
        ]

        const mergedData: AppData = {
          dailyVitals: { ...defaultState.dailyVitals, ...parsed.dailyVitals },
          goodDeeds: parsed.goodDeeds ?? defaultState.goodDeeds,
          loggedDeeds: parsed.loggedDeeds ?? defaultState.loggedDeeds,
          repentanceRecords: parsed.repentanceRecords ?? defaultState.repentanceRecords,
          cleanSlateRecords: parsed.cleanSlateRecords ?? defaultState.cleanSlateRecords,
          prayerCheckIns: parsed.prayerCheckIns ?? defaultState.prayerCheckIns,
          silentHeartPrayerCount: parsed.silentHeartPrayerCount ?? defaultState.silentHeartPrayerCount,
          sabbathPrepChecklist: parsed.sabbathPrepChecklist ?? defaultState.sabbathPrepChecklist,
          journalEntries: parsed.journalEntries ?? defaultState.journalEntries,
          nightlyReckonings: parsed.nightlyReckonings ?? defaultState.nightlyReckonings,
          reminders: deduplicatedReminders,
          eternityProgress: parsed.eternityProgress ?? defaultState.eternityProgress,
          prayerRhythm: parsed.prayerRhythm ?? defaultState.prayerRhythm,
          theme: parsed.theme ?? defaultState.theme,
          carouselCards: parsed.carouselCards ?? defaultState.carouselCards,
          deedIdeas: parsed.deedIdeas ?? defaultState.deedIdeas,
          prayerRequests: parsed.prayerRequests ?? defaultState.prayerRequests,
          groqSettings: parsed.groqSettings ?? defaultState.groqSettings,
          chatHistory: parsed.chatHistory ?? defaultState.chatHistory,
          scriptureMemoryVerses: parsed.scriptureMemoryVerses ?? defaultState.scriptureMemoryVerses,
          sabbathSettings: parsed.sabbathSettings ?? defaultState.sabbathSettings,
        }
        setData(mergedData)
      } catch (error) {
        console.error('Failed to parse stored data:', error)
      }
    }
    setIsLoaded(true)
  }, [])

  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    }
  }, [data, isLoaded])

  const setDailyVitals = (vitals: DailyVitals) => {
    setData((prev) => ({ ...prev, dailyVitals: vitals }))
  }

  const incrementPrayerCount = () => {
    setData((prev) => ({
      ...prev,
      dailyVitals: {
        ...prev.dailyVitals,
        prayerCount: Math.min(2, prev.dailyVitals.prayerCount + 1),
      },
    }))
  }

  const toggleBibleStudy = () => {
    setData((prev) => ({
      ...prev,
      dailyVitals: {
        ...prev.dailyVitals,
        bibleStudy: !prev.dailyVitals.bibleStudy,
      },
    }))
  }

  const incrementPurityStreak = () => {
    setData((prev) => ({
      ...prev,
      dailyVitals: {
        ...prev.dailyVitals,
        purityStreak: prev.dailyVitals.purityStreak + 1,
      },
    }))
  }

  const addGoodDeed = (deed: Omit<GoodDeed, 'id' | 'timestamp'>) => {
    const newDeed: GoodDeed = {
      ...deed,
      id: generateId(),
      timestamp: new Date().toISOString(),
    }
    setData((prev) => ({
      ...prev,
      goodDeeds: [...prev.goodDeeds, newDeed],
      dailyVitals: {
        ...prev.dailyVitals,
        goodDeedsCount: prev.dailyVitals.goodDeedsCount + 1,
      },
    }))
  }

  const deleteGoodDeed = (id: string) => {
    setData((prev) => ({
      ...prev,
      goodDeeds: prev.goodDeeds.filter((d) => d.id !== id),
      dailyVitals: {
        ...prev.dailyVitals,
        goodDeedsCount: Math.max(0, prev.dailyVitals.goodDeedsCount - 1),
      },
    }))
  }

  const updateGoodDeed = (id: string, deed: Partial<GoodDeed>) => {
    setData((prev) => ({
      ...prev,
      goodDeeds: prev.goodDeeds.map((d) => (d.id === id ? { ...d, ...deed } : d)),
    }))
  }

  const getTodayDeedsCount = (): number => {
    const today = getTodayDate()
    return data.goodDeeds.filter((deed) => deed.timestamp.startsWith(today)).length
  }

  const addRepentanceRecord = (record: Omit<RepentanceRecord, 'id' | 'timestamp'>) => {
    const newRecord: RepentanceRecord = {
      ...record,
      id: generateId(),
      timestamp: new Date().toISOString(),
    }
    setData((prev) => ({
      ...prev,
      repentanceRecords: [...prev.repentanceRecords, newRecord],
    }))
  }

  const resolveRepentanceRecord = (id: string) => {
    setData((prev) => ({
      ...prev,
      repentanceRecords: prev.repentanceRecords.map((r) =>
        r.id === id ? { ...r, resolved: true } : r
      ),
    }))
  }

  const addCleanSlateRecord = (burden: string) => {
    const newRecord: CleanSlateRecord = {
      id: generateId(),
      burden,
      timestamp: new Date().toISOString(),
    }
    setData((prev) => ({
      ...prev,
      cleanSlateRecords: [...prev.cleanSlateRecords, newRecord],
    }))
  }

  const addPrayerCheckIn = (checkIn: Omit<PrayerCheckIn, 'id' | 'timestamp'>) => {
    const newCheckIn: PrayerCheckIn = {
      ...checkIn,
      id: generateId(),
      timestamp: new Date().toISOString(),
    }
    setData((prev) => ({
      ...prev,
      prayerCheckIns: [...prev.prayerCheckIns, newCheckIn],
    }))
  }

  const incrementSilentHeartPrayer = () => {
    setData((prev) => ({
      ...prev,
      silentHeartPrayerCount: prev.silentHeartPrayerCount + 1,
    }))
  }

  const resetSilentHeartPrayer = () => {
    setData((prev) => ({
      ...prev,
      silentHeartPrayerCount: 0,
    }))
  }

  const toggleSabbathPrepItem = (id: string) => {
    setData((prev) => ({
      ...prev,
      sabbathPrepChecklist: prev.sabbathPrepChecklist.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      ),
    }))
  }

  const addSabbathPrepItem = (task: string) => {
    const newItem: SabbathPrepItem = {
      id: generateId(),
      task,
      completed: false,
    }
    setData((prev) => ({
      ...prev,
      sabbathPrepChecklist: [...prev.sabbathPrepChecklist, newItem],
    }))
  }

  const deleteSabbathPrepItem = (id: string) => {
    setData((prev) => ({
      ...prev,
      sabbathPrepChecklist: prev.sabbathPrepChecklist.filter((item) => item.id !== id),
    }))
  }

  const updateSabbathPrepItem = (id: string, task: string) => {
    setData((prev) => ({
      ...prev,
      sabbathPrepChecklist: prev.sabbathPrepChecklist.map((item) => (item.id === id ? { ...item, task } : item)),
    }))
  }

  const addJournalEntry = (entry: Omit<JournalEntry, 'id' | 'timestamp'>) => {
    const newEntry: JournalEntry = {
      ...entry,
      id: generateId(),
      timestamp: new Date().toISOString(),
    }
    setData((prev) => ({
      ...prev,
      journalEntries: [...prev.journalEntries, newEntry],
    }))
  }

  const deleteJournalEntry = (id: string) => {
    setData((prev) => ({
      ...prev,
      journalEntries: prev.journalEntries.filter((e) => e.id !== id),
    }))
  }

  const addNightlyReckoning = (reckoning: Omit<NightlyReckoning, 'id' | 'timestamp'>) => {
    const newReckoning: NightlyReckoning = {
      ...reckoning,
      id: generateId(),
      timestamp: new Date().toISOString(),
    }
    setData((prev) => ({
      ...prev,
      nightlyReckonings: [...prev.nightlyReckonings, newReckoning],
    }))
  }

  const deleteNightlyReckoning = (id: string) => {
    setData((prev) => ({
      ...prev,
      nightlyReckonings: prev.nightlyReckonings.filter((r) => r.id !== id),
    }))
  }

  const addReminder = (reminder: Omit<Reminder, 'id'>) => {
    const newReminder: Reminder = {
      ...reminder,
      id: generateId(),
    }
    setData((prev) => ({
      ...prev,
      reminders: [...prev.reminders, newReminder],
    }))
  }

  const toggleReminder = (id: string) => {
    setData((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
    }))
  }

  const deleteReminder = (id: string) => {
    setData((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== id),
    }))
  }

  const updateReminder = (id: string, reminder: Partial<Reminder>) => {
    setData((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => (r.id === id ? { ...r, ...reminder } : r)),
    }))
  }

  const toggleEternityProgress = (stageId: string) => {
    setData((prev) => {
      const progress = prev.eternityProgress.includes(stageId)
        ? prev.eternityProgress.filter((id) => id !== stageId)
        : [...prev.eternityProgress, stageId]
      return { ...prev, eternityProgress: progress }
    })
  }

  const togglePrayerRhythm = (period: 'morning' | 'midday' | 'evening' | 'bedtime') => {
    setData((prev) => {
      const today = getTodayDate()
      const currentRhythm = prev.prayerRhythm.date === today ? prev.prayerRhythm : {
        morning: false,
        midday: false,
        evening: false,
        bedtime: false,
        todayPrayed: false,
        currentStreak: 0,
        date: today,
      }
      return {
        ...prev,
        prayerRhythm: {
          ...currentRhythm,
          [period]: !currentRhythm[period],
        },
      }
    })
  }

  const setTheme = (theme: 'night' | 'day') => {
    setData((prev) => ({ ...prev, theme }))
  }

  const exportData = (): string => {
    // Check if user has export access
    if (userStatus) {
      const tier = userStatus.subscription
      if (tier === 'free_trial' || tier === 'free' || tier === 'starter') {
        // Temporarily allow export for all tiers during development
        // TODO: Re-enable tier gating after checkout is working
        // throw new Error('Export feature requires Pro or Lifetime tier. Upgrade to export your data.')
      }
    }
    return JSON.stringify(data, null, 2)
  }

  const importData = (jsonString: string): boolean => {
    try {
      const parsed = JSON.parse(jsonString)

      // Validate that parsed data has expected structure
      if (!parsed || typeof parsed !== 'object') {
        console.error('Invalid data: not an object')
        return false
      }

      // Merge with default state to ensure all fields exist
      const defaultState = createInitialState()
      const mergedData: AppData = {
        dailyVitals: { ...defaultState.dailyVitals, ...parsed.dailyVitals },
        goodDeeds: Array.isArray(parsed.goodDeeds) ? parsed.goodDeeds : defaultState.goodDeeds,
        loggedDeeds: Array.isArray(parsed.loggedDeeds) ? parsed.loggedDeeds : defaultState.loggedDeeds,
        repentanceRecords: Array.isArray(parsed.repentanceRecords) ? parsed.repentanceRecords : defaultState.repentanceRecords,
        cleanSlateRecords: Array.isArray(parsed.cleanSlateRecords) ? parsed.cleanSlateRecords : defaultState.cleanSlateRecords,
        prayerCheckIns: Array.isArray(parsed.prayerCheckIns) ? parsed.prayerCheckIns : defaultState.prayerCheckIns,
        silentHeartPrayerCount: typeof parsed.silentHeartPrayerCount === 'number' ? parsed.silentHeartPrayerCount : defaultState.silentHeartPrayerCount,
        sabbathPrepChecklist: Array.isArray(parsed.sabbathPrepChecklist) ? parsed.sabbathPrepChecklist : defaultState.sabbathPrepChecklist,
        journalEntries: Array.isArray(parsed.journalEntries) ? parsed.journalEntries : defaultState.journalEntries,
        nightlyReckonings: Array.isArray(parsed.nightlyReckonings) ? parsed.nightlyReckonings : defaultState.nightlyReckonings,
        reminders: Array.isArray(parsed.reminders) ? parsed.reminders : defaultState.reminders,
        eternityProgress: Array.isArray(parsed.eternityProgress) ? parsed.eternityProgress : defaultState.eternityProgress,
        prayerRhythm: parsed.prayerRhythm && typeof parsed.prayerRhythm === 'object' ? parsed.prayerRhythm : defaultState.prayerRhythm,
        theme: parsed.theme === 'night' || parsed.theme === 'day' ? parsed.theme : defaultState.theme,
        carouselCards: Array.isArray(parsed.carouselCards) ? parsed.carouselCards : defaultState.carouselCards,
        deedIdeas: Array.isArray(parsed.deedIdeas) ? parsed.deedIdeas : defaultState.deedIdeas,
        prayerRequests: Array.isArray(parsed.prayerRequests) ? parsed.prayerRequests : defaultState.prayerRequests,
        groqSettings: parsed.groqSettings && typeof parsed.groqSettings === 'object' ? { model: parsed.groqSettings.model || defaultState.groqSettings.model } : defaultState.groqSettings,
        chatHistory: Array.isArray(parsed.chatHistory) ? parsed.chatHistory : defaultState.chatHistory,
        scriptureMemoryVerses: Array.isArray(parsed.scriptureMemoryVerses) ? parsed.scriptureMemoryVerses : defaultState.scriptureMemoryVerses,
        sabbathSettings: parsed.sabbathSettings && typeof parsed.sabbathSettings === 'object' ? parsed.sabbathSettings : defaultState.sabbathSettings,
      }

      setData(mergedData)
      return true
    } catch (error) {
      console.error('Failed to import data:', error)
      return false
    }
  }

  const resetData = () => {
    const currentGroqSettings = data.groqSettings
    const newState = createInitialState()
    setData({ ...newState, groqSettings: currentGroqSettings })
  }

  const addCarouselCard = (card: Omit<CarouselCard, 'id'>) => {
    setData((prev) => ({
      ...prev,
      carouselCards: [...prev.carouselCards, { ...card, id: generateId() }],
    }))
  }

  const updateCarouselCard = (id: string, card: Partial<CarouselCard>) => {
    setData((prev) => ({
      ...prev,
      carouselCards: prev.carouselCards.map((c) => (c.id === id ? { ...c, ...card } : c)),
    }))
  }

  const deleteCarouselCard = (id: string) => {
    setData((prev) => ({
      ...prev,
      carouselCards: prev.carouselCards.filter((c) => c.id !== id),
    }))
  }

  const addDeedIdea = (idea: Omit<DeedIdea, 'id'>) => {
    setData((prev) => ({
      ...prev,
      deedIdeas: [...prev.deedIdeas, { ...idea, id: generateId() }],
    }))
  }

  const updateDeedIdea = (id: string, idea: Partial<DeedIdea>) => {
    setData((prev) => ({
      ...prev,
      deedIdeas: prev.deedIdeas.map((i) => (i.id === id ? { ...i, ...idea } : i)),
    }))
  }

  const deleteDeedIdea = (id: string) => {
    setData((prev) => ({
      ...prev,
      deedIdeas: prev.deedIdeas.filter((i) => i.id !== id),
    }))
  }

  const addPrayerRequest = (request: Omit<PrayerRequest, 'id' | 'timestamp'>) => {
    const newRequest: PrayerRequest = {
      ...request,
      id: generateId(),
      timestamp: new Date().toISOString(),
    }
    setData((prev) => ({
      ...prev,
      prayerRequests: [...prev.prayerRequests, newRequest],
    }))
  }

  const updatePrayerRequest = (id: string, updates: Partial<PrayerRequest>) => {
    setData((prev) => ({
      ...prev,
      prayerRequests: prev.prayerRequests.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    }))
  }

  const deletePrayerRequest = (id: string) => {
    setData((prev) => ({
      ...prev,
      prayerRequests: prev.prayerRequests.filter((r) => r.id !== id),
    }))
  }

  const setGroqSettings = (settings: GroqSettings) => {
    setData((prev) => ({
      ...prev,
      groqSettings: settings,
    }))
  }

  const addChatMessage = (message: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const newMessage: ChatMessage = {
      ...message,
      id: generateId(),
      timestamp: new Date().toISOString(),
    }
    setData((prev) => ({
      ...prev,
      chatHistory: [...prev.chatHistory, newMessage],
    }))
  }

  const clearChatHistory = () => {
    setData((prev) => ({
      ...prev,
      chatHistory: [],
    }))
  }

  // AI action handlers
  const logDeed = (deed: Omit<GoodDeed, 'id' | 'timestamp'>) => {
    const newDeed: GoodDeed = {
      ...deed,
      id: generateId(),
      timestamp: new Date().toISOString(),
    }
    setData((prev) => ({
      ...prev,
      loggedDeeds: [...(prev.loggedDeeds || []), newDeed],
      dailyVitals: {
        ...prev.dailyVitals,
        goodDeedsCount: prev.dailyVitals.goodDeedsCount + 1,
      },
    }))
  }

  const toggleReminderByTitle = (title: string, enabled: boolean) => {
    setData((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.title === title ? { ...r, enabled } : r
      ),
    }))
  }

  const markPrayerAnsweredByTitle = (title: string, testimony: string) => {
    setData((prev) => ({
      ...prev,
      prayerRequests: prev.prayerRequests.map((r) =>
        r.title === title ? { ...r, answered: true, testimony } : r
      ),
    }))
  }

  const addScriptureMemoryVerse = (verse: Omit<ScriptureMemoryVerse, 'id' | 'timestamp'>) => {
    const newVerse: ScriptureMemoryVerse = {
      ...verse,
      id: generateId(),
      timestamp: new Date().toISOString(),
    }
    setData((prev) => ({
      ...prev,
      scriptureMemoryVerses: [...(prev.scriptureMemoryVerses || []), newVerse],
    }))
  }

  const updateScriptureMemoryVerse = (id: string, verse: Partial<ScriptureMemoryVerse>) => {
    setData((prev) => ({
      ...prev,
      scriptureMemoryVerses: prev.scriptureMemoryVerses?.map((v) => (v.id === id ? { ...v, ...verse } : v)) || [],
    }))
  }

  const deleteScriptureMemoryVerse = (id: string) => {
    setData((prev) => ({
      ...prev,
      scriptureMemoryVerses: prev.scriptureMemoryVerses?.filter((v) => v.id !== id) || [],
    }))
  }

  const toggleScriptureMemoryMastery = (id: string) => {
    setData((prev) => ({
      ...prev,
      scriptureMemoryVerses: prev.scriptureMemoryVerses?.map((v) =>
        v.id === id ? { ...v, mastery: v.mastery === 'learning' ? 'anchored' : 'learning' } : v
      ) || [],
    }))
  }

  const setSabbathSettings = (settings: SabbathSettings) => {
    setData((prev) => ({
      ...prev,
      sabbathSettings: settings,
    }))
  }

  const toggleSabbathMode = () => {
    setData((prev) => ({
      ...prev,
      sabbathSettings: {
        ...prev.sabbathSettings,
        enabled: !prev.sabbathSettings?.enabled,
      },
    }))
  }

  // Tier gating functions
  const checkFeatureAccess = (feature: 'scripture_verses' | 'export' | 'deep_ai' | 'priority_support') => {
    if (!userStatus) {
      return { allowed: true, reason: 'User not authenticated' }
    }

    // Map Supabase tier to TierId
    const tierMap: Record<string, TierId> = {
      'free_trial': 'trial',
      'free': 'trial',
      'starter': 'starter',
      'pro': 'pro',
      'lifetime': 'lifetime',
    }
    const tier = tierMap[userStatus.subscription] || 'trial'
    const isTrialExpired = userStatus.subscription_status === 'trial_expired'

    // Map feature names to tier config feature names
    const featureMap: Record<typeof feature, Parameters<typeof isFeatureAvailable>[1]> = {
      'scripture_verses': 'unlimited_verses',
      'export': 'export',
      'deep_ai': 'deep_ai',
      'priority_support': 'priority_support',
    }

    const configFeature = featureMap[feature]

    // Special handling for scripture verses limit
    if (feature === 'scripture_verses') {
      const tierConfig = TIERS[tier]
      if (tierConfig.maxScriptureVerses !== 'unlimited') {
        if (data.scriptureMemoryVerses?.length >= tierConfig.maxScriptureVerses) {
          const requiredTier = getRequiredTierForFeature('unlimited_verses')
          return { 
            allowed: false, 
            reason: isTrialExpired 
              ? `Your 3-day trial has ended. Upgrade to ${TIERS[requiredTier].displayName} for unlimited scripture memory.`
              : `Free tier limited to ${tierConfig.maxScriptureVerses} scripture verses. Upgrade to ${TIERS[requiredTier].displayName} for unlimited memory.`,
            requiredTier,
          }
        }
      }
      return { allowed: true }
    }

    // Use tier config for other features
    if (!isFeatureAvailable(tier, configFeature)) {
      const requiredTier = getRequiredTierForFeature(configFeature as any)
      return { 
        allowed: false, 
        reason: `${feature.replace('_', ' ').toUpperCase()} feature requires ${TIERS[requiredTier].displayName} tier.`,
        requiredTier,
      }
    }

    return { allowed: true }
  }

  const checkTrialExpired = () => {
    return userStatus?.subscription_status === 'trial_expired'
  }

  // Fetch user status from Supabase
  useEffect(() => {
    const fetchUserStatus = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          // Check if email is verified
          if (!user.email_confirmed_at) {
            // Don't fetch status if email not verified
            setUserStatus(null)
            return
          }
          const status = await getUserStatus(user.id)
          setUserStatus(status)
        }
      } catch (error) {
        console.error('Failed to fetch user status:', error)
      }
    }
    fetchUserStatus()
  }, [])

  const value: AppContextType = {
    ...data,
    setDailyVitals,
    incrementPrayerCount,
    toggleBibleStudy,
    incrementPurityStreak,
    addGoodDeed,
    updateGoodDeed,
    deleteGoodDeed,
    getTodayDeedsCount,
    addRepentanceRecord,
    resolveRepentanceRecord,
    addCleanSlateRecord,
    addPrayerCheckIn,
    incrementSilentHeartPrayer,
    resetSilentHeartPrayer,
    toggleSabbathPrepItem,
    addSabbathPrepItem,
    updateSabbathPrepItem,
    deleteSabbathPrepItem,
    addJournalEntry,
    deleteJournalEntry,
    addNightlyReckoning,
    deleteNightlyReckoning,
    addReminder,
    updateReminder,
    toggleReminder,
    deleteReminder,
    toggleEternityProgress,
    togglePrayerRhythm,
    setTheme,
    exportData,
    importData,
    resetData,
    addCarouselCard,
    updateCarouselCard,
    deleteCarouselCard,
    addDeedIdea,
    updateDeedIdea,
    deleteDeedIdea,
    addPrayerRequest,
    updatePrayerRequest,
    deletePrayerRequest,
    setGroqSettings,
    addChatMessage,
    clearChatHistory,
    logDeed,
    toggleReminderByTitle,
    markPrayerAnsweredByTitle,
    addScriptureMemoryVerse,
    updateScriptureMemoryVerse,
    deleteScriptureMemoryVerse,
    toggleScriptureMemoryMastery,
    setSabbathSettings,
    toggleSabbathMode,
    userStatus,
    checkFeatureAccess,
    checkTrialExpired,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export const useApp = (): AppContextType => {
  const context = useContext(AppContext)
  if (!context) {
    throw new Error('useApp must be used within an AppProvider')
  }
  return context
}

