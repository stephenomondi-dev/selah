export interface DailyVitals {
  prayerCount: number
  bibleStudy: boolean
  goodDeedsCount: number
  purityStreak: number
  date: string
}

export type DeedCategory = 'Kindness to Others' | 'Secret Charity' | 'Forgiveness' | 'Self-Control' | 'Worship'

export interface GoodDeed {
  id: string
  description: string
  note?: string
  timestamp: string
  category: DeedCategory
}

export interface RepentanceRecord {
  id: string
  description: string
  timestamp: string
  resolved: boolean
}

export interface CleanSlateRecord {
  id: string
  burden: string
  timestamp: string
}

export interface PrayerCheckIn {
  id: string
  timestamp: string
  duration?: number
  notes?: string
}

export interface JournalEntry {
  id: string
  content: string
  timestamp: string
  mood?: string
}

export interface NightlyReckoning {
  id: string
  date: string
  gratitude: string
  confession: string
  growth: string
  prayerFocus: string
  timestamp: string
}

export interface Reminder {
  id: string
  title: string
  time: string
  days: number[]
  enabled: boolean
  message?: string
  isDefault?: boolean
}

export interface SabbathPrepItem {
  id: string
  task: string
  completed: boolean
}

export interface DeedIdea {
  id: string
  title: string
  category: DeedCategory
  isDefault?: boolean
}

export interface PrayerRequest {
  id: string
  title: string
  notes?: string
  answered: boolean
  testimony?: string
  timestamp: string
}

export interface GroqSettings {
  apiKey: string
  model: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
}

export interface AppData {
  dailyVitals: DailyVitals
  goodDeeds: GoodDeed[]
  loggedDeeds: GoodDeed[]
  repentanceRecords: RepentanceRecord[]
  cleanSlateRecords: CleanSlateRecord[]
  prayerCheckIns: PrayerCheckIn[]
  silentHeartPrayerCount: number
  sabbathPrepChecklist: SabbathPrepItem[]
  journalEntries: JournalEntry[]
  nightlyReckonings: NightlyReckoning[]
  reminders: Reminder[]
  eternityProgress: string[]
  prayerRhythm: {
    morning: boolean
    midday: boolean
    evening: boolean
    bedtime: boolean
    todayPrayed: boolean
    currentStreak: number
    date: string
  }
  theme: 'night' | 'day'
  carouselCards: CarouselCard[]
  deedIdeas: DeedIdea[]
  prayerRequests: PrayerRequest[]
  groqSettings: GroqSettings
  chatHistory: ChatMessage[]
  scriptureMemoryVerses: ScriptureMemoryVerse[]
  sabbathSettings: SabbathSettings
}

export type Tab = 'sanctuary' | 'deeds' | 'eternity' | 'shield' | 'journal'

export interface CarouselCard {
  id: string
  title: string
  scripture: string
  verses: string
  description: string
}

export interface ScriptureMemoryVerse {
  id: string
  reference: string
  text: string
  revealed: boolean
  mastery: 'learning' | 'anchored'
  timestamp: string
}

export interface SabbathSettings {
  enabled: boolean
  fridaySunsetHour: number
  fridaySunsetMinute: number
  saturdaySundownHour: number
  saturdaySundownMinute: number
}
