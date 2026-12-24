export interface ApiError {
  error: string
  details?: string
  credit_balance?: number
  credits_needed?: number
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatResponse {
  id: string
  choices: Array<{
    message: {
      role: string
      content: string
    }
    finish_reason: string
  }>
  usage: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
    credits_used: number
    remaining_credits: number
  }
}

const API_URL = import.meta.env.VITE_API_URL || 'https://selah-api.evalora-studio.workers.dev'

/**
 * Call the Selah AI backend (Cloudflare Worker)
 */
export async function callSelahAI(
  messages: ChatMessage[],
  model: string = 'llama-3.3-70b-versatile',
  maxTokens: number = 900,
  temperature: number = 0.7
): Promise<ChatResponse | ApiError> {
  try {
    // Get Supabase session
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.access_token) {
      return { error: 'Authentication required', details: 'Please sign in to use AI features' }
    }

    const response = await fetch(`${API_URL}/api/ai`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        messages,
        model,
        max_tokens: maxTokens,
        temperature,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      if (response.status === 401) {
        return { error: 'Authentication failed', details: 'Please sign in again' }
      }
      if (response.status === 402) {
        return {
          error: 'Insufficient credits',
          details: 'Top up your credits to continue',
          credit_balance: data.credit_balance,
          credits_needed: data.credits_needed,
        }
      }
      return { error: 'API error', details: data.error || data.details || 'Unknown error' }
    }

    return data as ChatResponse
  } catch (error) {
    return { error: 'Network error', details: error instanceof Error ? error.message : 'Unknown error' }
  }
}

/**
 * Stream AI response (for future streaming support)
 */
export async function streamSelahAI(
  messages: ChatMessage[],
  model: string = 'llama-3.3-70b-versatile',
  maxTokens: number = 900,
  temperature: number = 0.7,
  _onChunk: (chunk: string) => void
): Promise<ChatResponse | ApiError> {
  // For now, use non-streaming call
  // In Phase 3, implement true streaming with Server-Sent Events
  return callSelahAI(messages, model, maxTokens, temperature)
}

// Import supabase client
import { supabase } from './supabase'
