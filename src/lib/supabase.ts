import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type User = {
  id: string
  email: string
  full_name?: string
}

export type UserStatus = {
  subscription: 'free_trial' | 'free' | 'starter' | 'pro' | 'lifetime'
  subscription_status: string
  trial_ends_at?: string
  credit_balance: number
}

export async function getCurrentUser(): Promise<User | null> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  return {
    id: user.id,
    email: user.email || '',
    full_name: user.user_metadata?.full_name,
  }
}

export async function getUserStatus(userId: string): Promise<UserStatus | null> {
  const { data, error } = await supabase.rpc('get_user_status', {
    p_user_id: userId,
  })
  if (error) return null
  return data as UserStatus
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })
  return { data, error }
}

export async function signUp(email: string, password: string, fullName?: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName || '',
      },
    },
  })
  return { data, error }
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  return { error }
}

export function onAuthStateChange(callback: (user: User | null) => void) {
  return supabase.auth.onAuthStateChange((_event, session) => {
    if (session?.user) {
      callback({
        id: session.user.id,
        email: session.user.email || '',
        full_name: session.user.user_metadata?.full_name,
      })
    } else {
      callback(null)
    }
  })
}
