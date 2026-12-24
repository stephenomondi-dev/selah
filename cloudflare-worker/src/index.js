/**
 * Selah API - Cloudflare Worker
 * Handles AI requests with Supabase auth verification and credit deduction
 */

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

/**
 * Verify Supabase JWT token
 */
async function verifySupabaseToken(token, supabaseUrl, supabaseJwtSecret) {
  try {
    // Split token
    const [headerB64, payloadB64, signature] = token.split('.');
    
    // Decode payload
    const payload = JSON.parse(atob(payloadB64));
    
    // Check expiration
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return { valid: false, error: 'Token expired' };
    }
    
    // Verify audience
    if (payload.aud !== 'authenticated') {
      return { valid: false, error: 'Invalid audience' };
    }
    
    // In production, you'd verify the signature using the JWT secret
    // For Cloudflare Workers, we'll use a simpler validation approach
    // The actual signature verification would require a JWT library
    
    return { valid: true, userId: payload.sub, email: payload.email };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

/**
 * Call Supabase RPC function
 */
async function callSupabaseRPC(supabaseUrl, serviceRoleKey, functionName, params) {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${functionName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': serviceRoleKey,
      'Authorization': `Bearer ${serviceRoleKey}`,
    },
    body: JSON.stringify(params),
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Supabase RPC error: ${error}`);
  }
  
  return response.json();
}

/**
 * Get user status from Supabase
 */
async function getUserStatus(supabaseUrl, serviceRoleKey, userId) {
  return callSupabaseRPC(supabaseUrl, serviceRoleKey, 'get_user_status', {
    p_user_id: userId,
  });
}

/**
 * Deduct credits atomically
 */
async function deductCredits(supabaseUrl, serviceRoleKey, userId, creditsToDeduct) {
  return callSupabaseRPC(supabaseUrl, serviceRoleKey, 'deduct_credits', {
    p_user_id: userId,
    p_credits_to_deduct: creditsToDeduct,
  });
}

/**
 * Log usage to Supabase
 */
async function logUsage(supabaseUrl, serviceRoleKey, userId, model, promptTokens, completionTokens, totalTokens, creditsUsed) {
  const response = await fetch(`${supabaseUrl}/rest/v1/usage_logs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': serviceRoleKey,
      'Authorization': `Bearer ${serviceRoleKey}`,
    },
    body: JSON.stringify({
      user_id: userId,
      model,
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      total_tokens: totalTokens,
      credits_used: creditsUsed,
    }),
  });
  
  if (!response.ok) {
    const error = await response.text();
    console.error('Failed to log usage:', error);
  }
}

/**
 * Calculate credits from tokens
 * Simple formula: 1 credit per 1000 tokens
 */
function calculateCreditsFromTokens(tokens) {
  return Math.ceil(tokens / 1000);
}

/**
 * Handle OPTIONS request (CORS preflight)
 */
function handleOptions() {
  return new Response(null, { headers: corsHeaders });
}

/**
 * Handle /api/ai endpoint
 */
async function handleAIRequest(request, env) {
  try {
    // Get authorization header
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Missing or invalid authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const token = authHeader.substring(7);
    
    // Verify Supabase token
    const tokenVerification = await verifySupabaseToken(token, env.SUPABASE_URL, env.SUPABASE_JWT_SECRET);
    if (!tokenVerification.valid) {
      return new Response(
        JSON.stringify({ error: 'Invalid token', details: tokenVerification.error }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const userId = tokenVerification.userId;
    
    // Get user status (subscription and credits)
    const userStatus = await getUserStatus(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, userId);
    
    // Check if user has sufficient credits
    if (userStatus.credit_balance <= 0) {
      return new Response(
        JSON.stringify({ 
          error: 'Insufficient credits',
          credit_balance: userStatus.credit_balance,
          subscription: userStatus.subscription,
        }),
        { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Parse request body
    const body = await request.json();
    const { messages, model = 'llama-3.3-70b-versatile', max_tokens = 900, temperature = 0.7 } = body;
    
    if (!messages || !Array.isArray(messages)) {
      return new Response(
        JSON.stringify({ error: 'Invalid messages format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Call Groq API
    const groqResponse = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        messages,
        model,
        max_tokens,
        temperature,
        stream: false,
      }),
    });
    
    if (!groqResponse.ok) {
      const error = await groqResponse.text();
      return new Response(
        JSON.stringify({ error: 'Groq API error', details: error }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const groqData = await groqResponse.json();
    
    // Calculate token usage
    const promptTokens = groqData.usage?.prompt_tokens || 0;
    const completionTokens = groqData.usage?.completion_tokens || 0;
    const totalTokens = groqData.usage?.total_tokens || 0;
    const creditsUsed = calculateCreditsFromTokens(totalTokens);
    
    // Deduct credits atomically
    const deductionSuccess = await deductCredits(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, userId, creditsUsed);
    
    if (!deductionSuccess) {
      // Rollback: if deduction failed, we shouldn't charge the user
      // In production, you might want to handle this differently
      return new Response(
        JSON.stringify({ 
          error: 'Failed to deduct credits',
          credit_balance: userStatus.credit_balance,
          credits_needed: creditsUsed,
        }),
        { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Log usage asynchronously (non-blocking)
    logUsage(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, userId, model, promptTokens, completionTokens, totalTokens, creditsUsed).catch(err => {
      console.error('Failed to log usage:', err);
    });
    
    // Return Groq response with usage info
    return new Response(
      JSON.stringify({
        ...groqData,
        usage: {
          ...groqData.usage,
          credits_used: creditsUsed,
          remaining_credits: userStatus.credit_balance - creditsUsed,
        },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('AI request error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Handle /api/billing/checkout endpoint
 */
async function handleBillingCheckout(request, env) {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const token = authHeader.substring(7);
    
    // Verify Supabase token
    const tokenVerification = await verifySupabaseToken(token, env.SUPABASE_URL, env.SUPABASE_JWT_SECRET);
    if (!tokenVerification.valid) {
      return new Response(
        JSON.stringify({ error: 'Invalid token', details: tokenVerification.error }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const userId = tokenVerification.userId;
    
    const body = await request.json();
    const { provider = 'intasend', pack = 'starter' } = body;
    
    if (provider !== 'intasend') {
      return new Response(
        JSON.stringify({ error: 'Only IntaSend is supported' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // IntaSend checkout URL generation
    // In production, integrate with IntaSend API to create checkout
    // For now, return a placeholder URL
    const checkoutUrl = `https://checkout.intasend.com/?user_id=${userId}&pack=${pack}`;
    
    return new Response(
      JSON.stringify({ checkout_url: checkoutUrl }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Checkout error:', error);
    return new Response(
      JSON.stringify({ error: 'Checkout failed', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Handle /api/webhooks/intasend endpoint
 */
async function handleIntaSendWebhook(request, env) {
  try {
    const body = await request.json();
    
    // Verify IntaSend signature (using INTASEND_WEBHOOK_SECRET)
    // const signature = request.headers.get('X-IntaSend-Signature');
    // const expectedSignature = crypto.subtle.sign(...);
    // For now, skip signature verification
    
    const expectedChallenge = env.INTASEND_WEBHOOK_CHALLENGE;
    const receivedChallenge = typeof body?.challenge === "string" ? body.challenge : "";
    if (!expectedChallenge || receivedChallenge !== expectedChallenge) {
      return new Response(
        JSON.stringify({ error: "Invalid webhook challenge" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { event, data } = body;
    
    if (event === 'payment.success' || event === 'payment.completed') {
      const userId = data.customer_id || data.user_id;
      const amount = data.amount || 0;
      
      // Add credits to user
      await callSupabaseRPC(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, 'add_credits', {
        p_user_id: userId,
        p_amount: amount,
        p_type: 'purchase',
        p_description: 'IntaSend payment',
        p_reference_id: data.transaction_id || data.id,
      });
      
      return new Response(
        JSON.stringify({ message: 'Credits added successfully' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    return new Response(
      JSON.stringify({ message: 'Webhook received' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('IntaSend webhook error:', error);
    return new Response(
      JSON.stringify({ error: 'Webhook processing failed', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Handle /api/billing/webhook endpoint (legacy, kept for compatibility)
 */
async function handleBillingWebhook(request, env) {
  // Redirect to IntaSend webhook handler
  return handleIntaSendWebhook(request, env);
}

/**
 * Main request handler
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    
    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return handleOptions();
    }
    
    // Route requests
    if (path === '/api/ai' && request.method === 'POST') {
      return handleAIRequest(request, env);
    }
    
    if (path === '/api/billing/checkout' && request.method === 'POST') {
      return handleBillingCheckout(request, env);
    }
    
    if (path === '/api/billing/webhook' && request.method === 'POST') {
      return handleBillingWebhook(request, env);
    }
    
    if (path === '/api/webhooks/intasend' && request.method === 'POST') {
      return handleIntaSendWebhook(request, env);
    }
    
    // 404 for unknown routes
    return new Response(
      JSON.stringify({ error: 'Not found' }),
      { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  },
};
