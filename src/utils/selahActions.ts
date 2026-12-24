import type { AppData } from '../types'

export interface SelahAction {
  type: 'create_journal_entry' | 'log_deed' | 'add_deed_idea' | 'add_prayer_request' | 'mark_prayer_answered' | 'add_reminder' | 'toggle_reminder' | 'add_carousel_card'
  params: any
  suggested?: boolean
}

export interface SelahActionCard {
  id: string
  type: SelahAction['type']
  title: string
  description: string
  params: any
  suggested: boolean
  applied?: boolean
}

export function buildAppContextSnapshot(state: AppData): string {
  const parts: string[] = []

  // Vitals & Streaks
  parts.push(`**Spiritual Vitals:**`)
  parts.push(`- Prayer Streak: ${state.prayerRhythm?.currentStreak || 0} days`)
  parts.push(`- Today's Prayer: ${state.prayerRhythm?.todayPrayed ? 'Completed' : 'Not yet'}`)
  parts.push(`- Clean Slate: ${state.cleanSlateRecords?.length || 0} records`)

  // Recent Deeds
  const recentDeeds = state.loggedDeeds?.slice(-3) || []
  parts.push(`\n**Recent Good Deeds:**`)
  if (recentDeeds.length === 0) {
    parts.push(`- No deeds logged yet`)
  } else {
    recentDeeds.forEach(deed => {
      parts.push(`- ${deed.description} (${deed.category})`)
    })
  }
  parts.push(`- Total logged: ${state.loggedDeeds?.length || 0}`)

  // Custom Deed Ideas
  const customIdeas = state.deedIdeas?.filter(d => !d.isDefault) || []
  if (customIdeas.length > 0) {
    parts.push(`\n**Custom Deed Ideas:**`)
    customIdeas.slice(0, 3).forEach(idea => {
      parts.push(`- ${idea.title} (${idea.category})`)
    })
  }

  // Prayer Requests
  const activePrayers = state.prayerRequests?.filter(p => !p.answered) || []
  const answeredPrayers = state.prayerRequests?.filter(p => p.answered) || []
  parts.push(`\n**Prayer Requests:**`)
  parts.push(`- Active: ${activePrayers.length}`)
  if (activePrayers.length > 0) {
    activePrayers.slice(0, 2).forEach(p => {
      parts.push(`  • ${p.title}`)
    })
  }
  parts.push(`- Answered: ${answeredPrayers.length}`)

  // Reminders
  const enabledReminders = state.reminders?.filter(r => r.enabled) || []
  parts.push(`\n**Daily Reminders:**`)
  parts.push(`- Active: ${enabledReminders.length}`)
  if (enabledReminders.length > 0) {
    enabledReminders.slice(0, 2).forEach(r => {
      parts.push(`  • ${r.title} at ${r.time}`)
    })
  }

  // Latest Journal Entry
  const latestEntry = state.nightlyReckonings?.[state.nightlyReckonings.length - 1]
  if (latestEntry) {
    parts.push(`\n**Latest Evening Reckoning:**`)
    parts.push(`- Date: ${latestEntry.date}`)
    parts.push(`- Gratitude: ${latestEntry.gratitude?.substring(0, 50)}...`)
  }

  // Pattern Digest (7-14 day trends)
  const fourteenDaysAgo = new Date()
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14)

  const recentReckonings = state.nightlyReckonings?.filter(r => new Date(r.timestamp) >= fourteenDaysAgo) || []
  const recentDeedsForPattern = state.loggedDeeds?.filter(d => new Date(d.timestamp) >= fourteenDaysAgo) || []
  const recentPrayersForPattern = state.prayerRequests?.filter(p => new Date(p.timestamp) >= fourteenDaysAgo) || []

  if (recentReckonings.length > 0 || recentDeedsForPattern.length > 0 || recentPrayersForPattern.length > 0) {
    parts.push(`\n**Pattern Digest (Past 14 Days):**`)

    // Reckoning themes
    if (recentReckonings.length > 0) {
      const gratitudeCount = recentReckonings.filter(r => r.gratitude?.length > 20).length
      const confessionCount = recentReckonings.filter(r => r.confession?.length > 20).length
      const growthCount = recentReckonings.filter(r => r.growth?.length > 20).length

      if (gratitudeCount > confessionCount && gratitudeCount > growthCount) {
        parts.push(`- Strong gratitude focus (${gratitudeCount} entries)`)
      } else if (confessionCount > gratitudeCount && confessionCount > growthCount) {
        parts.push(`- Frequent confession/reflection (${confessionCount} entries)`)
      } else if (growthCount > gratitudeCount && growthCount > confessionCount) {
        parts.push(`- Notable growth emphasis (${growthCount} entries)`)
      }
    }

    // Deed categories
    if (recentDeedsForPattern.length > 0) {
      const categoryCounts = recentDeedsForPattern.reduce((acc, deed) => {
        acc[deed.category] = (acc[deed.category] || 0) + 1
        return acc
      }, {} as Record<string, number>)

      const topCategory = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])[0]
      if (topCategory) {
        parts.push(`- Most active deed category: ${topCategory[0]} (${topCategory[1]} times)`)
      }
    }

    // Prayer burden level
    if (recentPrayersForPattern.length > 0) {
      const activeRatio = recentPrayersForPattern.filter(p => !p.answered).length / recentPrayersForPattern.length
      if (activeRatio > 0.7) {
        parts.push(`- High prayer burden (${Math.round(activeRatio * 100)}% active)`)
      } else if (activeRatio < 0.3) {
        parts.push(`- Many answered prayers (${Math.round((1 - activeRatio) * 100)}% answered)`)
      }
    }

    // Journal consistency
    if (recentReckonings.length > 0) {
      const weeklyCount = recentReckonings.filter(r => new Date(r.timestamp) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).length
      if (weeklyCount >= 5) {
        parts.push(`- Consistent journaling (${weeklyCount} entries this week)`)
      } else if (weeklyCount <= 1) {
        parts.push(`- Low journaling consistency (${weeklyCount} entry this week)`)
      }
    }
  }

  return parts.join('\n')
}

export const GROQ_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'create_journal_entry',
      description: 'Create a new Evening Reckoning journal entry for the user. Extract gratitude, confession, growth, and prayerFocus from the conversation. Use gentle placeholders like "Silent reflection tonight" only for unmentioned fields. If the chat history has zero personal details, ask ONE short follow-up question first, then emit this function call.',
      parameters: {
        type: 'object',
        properties: {
          date: {
            type: 'string',
            description: 'Date in YYYY-MM-DD format (default to today)'
          },
          gratitude: {
            type: 'string',
            description: 'What the user is grateful for today (use placeholder if not mentioned)'
          },
          confession: {
            type: 'string',
            description: 'Areas where the user fell short and needs forgiveness (use placeholder if not mentioned)'
          },
          growth: {
            type: 'string',
            description: 'Areas of spiritual growth or victories (use placeholder if not mentioned)'
          },
          prayerFocus: {
            type: 'string',
            description: 'Specific prayer requests or focus for tomorrow (use placeholder if not mentioned)'
          }
        },
        required: ['date', 'gratitude', 'confession', 'growth', 'prayerFocus']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'log_deed',
      description: 'Log a good deed that the user completed. Extract the kind act, category (Kindness to Others, Secret Charity, Forgiveness, Self-Control, or Worship), and any note from the conversation. If no deed is mentioned, ask ONE short follow-up question first, then emit this function call.',
      parameters: {
        type: 'object',
        properties: {
          description: {
            type: 'string',
            description: 'Description of the good deed'
          },
          category: {
            type: 'string',
            description: 'Category of the deed (must be one of: Kindness to Others, Secret Charity, Forgiveness, Self-Control, Worship)'
          },
          note: {
            type: 'string',
            description: 'Optional note about the deed'
          }
        },
        required: ['description', 'category']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'add_prayer_request',
      description: 'Add a new prayer request for the user. Extract the title and notes from the conversation. If no prayer is mentioned, ask ONE short follow-up question first, then emit this function call.',
      parameters: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Title or summary of the prayer request'
          },
          notes: {
            type: 'string',
            description: 'Detailed notes about the prayer request'
          },
          answered: {
            type: 'boolean',
            description: 'Whether the prayer is answered (default false)'
          }
        },
        required: ['title']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'add_deed_idea',
      description: 'Add a new custom good deed idea to the generator',
      parameters: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Title of the deed idea'
          },
          category: {
            type: 'string',
            description: 'Category of the deed idea'
          }
        },
        required: ['title', 'category']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'mark_prayer_answered',
      description: 'Mark an existing prayer request as answered with a testimony',
      parameters: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Title of the prayer request to mark as answered'
          },
          testimony: {
            type: 'string',
            description: 'Testimony of how the prayer was answered'
          }
        },
        required: ['title', 'testimony']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'add_reminder',
      description: 'Add a new daily reminder for the user',
      parameters: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Title of the reminder'
          },
          time: {
            type: 'string',
            description: 'Time for the reminder in HH:MM format'
          },
          message: {
            type: 'string',
            description: 'Optional message for the reminder'
          }
        },
        required: ['title', 'time']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'toggle_reminder',
      description: 'Enable or disable an existing reminder',
      parameters: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Title of the reminder to toggle'
          },
          enabled: {
            type: 'boolean',
            description: 'Whether to enable (true) or disable (false) the reminder'
          }
        },
        required: ['title', 'enabled']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'add_carousel_card',
      description: 'Add a new Scripture encouragement card to the carousel',
      parameters: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Title of the encouragement card'
          },
          scripture: {
            type: 'string',
            description: 'Scripture reference (e.g., "Psalm 23")'
          },
          verses: {
            type: 'string',
            description: 'Key verses or text'
          },
          description: {
            type: 'string',
            description: 'Brief description or reflection'
          }
        },
        required: ['title', 'scripture', 'verses', 'description']
      }
    }
  }
]

export function parseActionFromMarkdown(content: string): SelahAction | null {
  // Try to parse fenced ```selah-action JSON block
  const actionMatch = content.match(/```selah-action\n([\s\S]*?)\n```/)
  if (actionMatch) {
    try {
      const action = JSON.parse(actionMatch[1])
      return action
    } catch {
      return null
    }
  }
  return null
}

export function getActionCardTitle(type: SelahAction['type']): string {
  const titles: Record<SelahAction['type'], string> = {
    create_journal_entry: 'Create Journal Entry',
    log_deed: 'Log Good Deed',
    add_deed_idea: 'Add Deed Idea',
    add_prayer_request: 'Add Prayer Request',
    mark_prayer_answered: 'Mark Prayer Answered',
    add_reminder: 'Add Reminder',
    toggle_reminder: 'Toggle Reminder',
    add_carousel_card: 'Add Encouragement Card'
  }
  return titles[type]
}

export function getActionCardDescription(type: SelahAction['type'], params: any): string {
  switch (type) {
    case 'create_journal_entry':
      return `Add Evening Reckoning: ${params.gratitude?.substring(0, 30)}...`
    case 'log_deed':
      return `Log: ${params.description} (${params.category})`
    case 'add_deed_idea':
      return `Add idea: ${params.title} (${params.category})`
    case 'add_prayer_request':
      return `Pray for: ${params.title}`
    case 'mark_prayer_answered':
      return `Mark "${params.title}" as answered`
    case 'add_reminder':
      return `Remind: ${params.title} at ${params.time}`
    case 'toggle_reminder':
      return `${params.enabled ? 'Enable' : 'Disable'}: ${params.title}`
    case 'add_carousel_card':
      return `Add card: ${params.title} - ${params.scripture}`
    default:
      return 'Apply action'
  }
}
