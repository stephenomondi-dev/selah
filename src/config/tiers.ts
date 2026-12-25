/**
 * Single Source of Truth for Selah Subscription Tiers
 * This configuration drives:
 * - Landing page pricing cards
 * - AppContext feature gating
 * - Worker entitlement enforcement
 * - Dashboard UI indicators
 */

export type TierId = 'trial' | 'starter' | 'pro' | 'lifetime'

export interface TierConfig {
  id: TierId
  name: string
  displayName: string
  price: string
  period: string
  description: string
  // Credits
  credits: number
  creditsMonthly: boolean // true = recurring monthly, false = one-time
  // Scripture
  maxScriptureVerses: number | 'unlimited'
  // Features
  aiEnabled: boolean
  aiContextDepth: 'basic' | 'deep'
  exportEnabled: boolean
  prioritySupport: boolean
  streakTracking: 'basic' | 'full'
  // Features list for pricing cards
  features: string[]
  // Trial/expiration
  trialDays?: number
  requiresPayment: boolean
}

export const TIERS: Record<TierId, TierConfig> = {
  trial: {
    id: 'trial',
    name: '3-Day Free Trial',
    displayName: 'Free Trial',
    price: 'Free',
    period: '3 days',
    description: 'Try everything risk-free',
    credits: 100,
    creditsMonthly: false,
    maxScriptureVerses: 10,
    aiEnabled: true,
    aiContextDepth: 'basic',
    exportEnabled: false,
    prioritySupport: false,
    streakTracking: 'basic',
    trialDays: 3,
    requiresPayment: false,
    features: [
      '100 credits to start',
      'All AI features unlocked',
      'Journal & deeds tracking',
      'Prayer request management',
      '10 scripture verses',
      'No credit card required',
    ],
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    displayName: 'Starter',
    price: '$7',
    period: 'once',
    description: 'Perfect for daily spiritual growth',
    credits: 1000,
    creditsMonthly: true,
    maxScriptureVerses: 'unlimited',
    aiEnabled: true,
    aiContextDepth: 'basic',
    exportEnabled: false,
    prioritySupport: false,
    streakTracking: 'full',
    requiresPayment: true,
    features: [
      '1,000 credits per month',
      'Unlimited scripture memory',
      'Full journal & deeds tracking',
      'Prayer request management',
      'Sabbath prep checklist',
      'Basic AI guidance',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    displayName: 'Pro',
    price: '$23',
    period: 'once',
    description: 'For deep spiritual insight',
    credits: 3500,
    creditsMonthly: true,
    maxScriptureVerses: 'unlimited',
    aiEnabled: true,
    aiContextDepth: 'deep',
    exportEnabled: true,
    prioritySupport: true,
    streakTracking: 'full',
    requiresPayment: true,
    features: [
      '3,500 credits per month',
      'Deep multi-turn AI context',
      'Export journal & data',
      'Priority support',
      'Everything in Starter',
      'Advanced AI features',
    ],
  },
  lifetime: {
    id: 'lifetime',
    name: 'Lifetime',
    displayName: 'Lifetime',
    price: '$145',
    period: 'once',
    description: 'One-time payment, lifetime access',
    credits: 1500,
    creditsMonthly: true,
    maxScriptureVerses: 'unlimited',
    aiEnabled: true,
    aiContextDepth: 'deep',
    exportEnabled: true,
    prioritySupport: true,
    streakTracking: 'full',
    requiresPayment: true,
    features: [
      '1,500 monthly credit allowance (no subscription)',
      'All Pro features included',
      'One-time payment',
      'No subscription ever',
      'Future updates included',
      'Best long-term value',
    ],
  },
}

/**
 * Get tier config by ID
 */
export function getTierConfig(tierId: TierId): TierConfig {
  return TIERS[tierId]
}

/**
 * Check if a feature is available for a tier
 */
export function isFeatureAvailable(
  tierId: TierId,
  feature: 'ai' | 'deep_ai' | 'export' | 'priority_support' | 'unlimited_verses' | 'full_streak'
): boolean {
  const tier = TIERS[tierId];
  switch (feature) {
    case 'ai':
      return tier.aiEnabled
    case 'deep_ai':
      return tier.aiContextDepth === 'deep'
    case 'export':
      return tier.exportEnabled
    case 'priority_support':
      return tier.prioritySupport
    case 'unlimited_verses':
      return tier.maxScriptureVerses === 'unlimited'
    case 'full_streak':
      return tier.streakTracking === 'full'
    default:
      return false
  }
}

/**
 * Get the minimum tier required for a feature
 */
export function getRequiredTierForFeature(
  feature: 'deep_ai' | 'export' | 'priority_support' | 'unlimited_verses' | 'full_streak'
): TierId {
  switch (feature) {
    case 'deep_ai':
    case 'export':
    case 'priority_support':
      return 'pro'
    case 'unlimited_verses':
    case 'full_streak':
      return 'starter'
    default:
      return 'starter'
  }
}

/**
 * Get max credits per AI request for a tier
 */
export function getMaxCreditsPerRequest(tierId: TierId): number {
  switch (tierId) {
    case 'trial':
      return 50
    case 'starter':
      return 100
    case 'pro':
    case 'lifetime':
      return 200
    default:
      return 50
  }
}


