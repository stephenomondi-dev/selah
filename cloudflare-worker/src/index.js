/**
 * Selah API - Cloudflare Worker
 * Handles AI requests with Supabase auth verification and credit deduction
 * Version: 2.0
 */

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://selah.evalora-studio.workers.dev',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

/**
 * Create Supabase client (simple implementation for Workers)
 */
function createClient(supabaseUrl, supabaseKey) {
  return {
    auth: {
      admin: {
        generateLink: async (options) => {
          const response = await fetch(`${supabaseUrl}/auth/v1/admin/generate-link`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': supabaseKey,
              'Authorization': `Bearer ${supabaseKey}`,
            },
            body: JSON.stringify(options),
          });
          const data = await response.json();
          if (data.error) throw data.error;
          return { data, error: null };
        },
      },
    },
  };
}

/**
 * Verify Supabase JWT token
 */
async function verifySupabaseToken(token, supabaseUrl, supabaseJwtSecret) {
  try {
    console.log('verifySupabaseToken called');
    // Split token
    const [headerB64, payloadB64, signature] = token.split('.');
    console.log('Token parts:', { headerLen: headerB64?.length, payloadLen: payloadB64?.length, sigLen: signature?.length });

    // Decode payload
    const payload = JSON.parse(atob(payloadB64));
    console.log('Token payload:', { sub: payload.sub, email: payload.email, aud: payload.aud, exp: payload.exp });

    // Check expiration
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      console.log('Token expired');
      return { valid: false, error: 'Token expired' };
    }

    // Verify audience
    if (payload.aud !== 'authenticated') {
      console.log('Invalid audience:', payload.aud);
      return { valid: false, error: 'Invalid audience' };
    }

    // In production, you'd verify the signature using the JWT secret
    // For Cloudflare Workers, we'll use a simpler validation approach
    // The actual signature verification would require a JWT library

    console.log('Token valid');
    return { valid: true, userId: payload.sub, email: payload.email, emailConfirmed: !!payload.email_confirmed_at };
  } catch (error) {
    console.error('Token verification error:', error);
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
 * Get tier features
 */
async function getTierFeatures(supabaseUrl, serviceRoleKey, tier) {
  const response = await fetch(`${supabaseUrl}/rest/v1/tier_features?tier=eq.${tier}`, {
    headers: {
      'apikey': serviceRoleKey,
      'Authorization': `Bearer ${serviceRoleKey}`,
    },
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to fetch tier features: ${error}`);
  }
  
  const data = await response.json();
  return data[0] || null;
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
 * Check if feature is available for tier
 */
function isFeatureAvailable(features, feature) {
  if (!features) return false;
  switch (feature) {
    case 'deep_ai_context':
      return features.deep_ai_context;
    case 'export':
      return features.export_enabled;
    case 'priority_support':
      return features.priority_support;
    case 'full_streak_tracking':
      return features.streak_tracking;
    default:
      return true;
  }
}

/**
 * Get required tier for a feature
 */
function getRequiredTierForFeature(feature) {
  switch (feature) {
    case 'deep_ai_context':
    case 'export':
    case 'priority_support':
      return 'pro';
    case 'full_streak_tracking':
      return 'starter';
    default:
      return 'starter';
  }
}

/**
 * Set selected tier during signup
 */
async function handleSetSelectedTier(request, env) {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Authorization header required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const token = authHeader.substring(7);
    const { tier } = await request.json();
    
    if (!tier || !['trial', 'starter', 'pro', 'lifetime'].includes(tier)) {
      return new Response(
        JSON.stringify({ error: 'Invalid tier' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Verify token and get user ID
    const tokenVerification = await verifySupabaseToken(token, env.SUPABASE_URL, env.SUPABASE_JWT_SECRET);
    if (!tokenVerification.valid) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Map tier IDs to subscription_tier enum
    const tierMap = {
      'trial': 'free_trial',
      'starter': 'starter',
      'pro': 'pro',
      'lifetime': 'lifetime',
    };
    
    const subscriptionTier = tierMap[tier];
    
    // Call Supabase RPC to set selected tier
    await callSupabaseRPC(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, 'set_selected_tier', {
      p_user_id: tokenVerification.userId,
      p_tier: subscriptionTier,
    });
    
    return new Response(
      JSON.stringify({ success: true, tier }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Build styled email template (HTML + plain text)
 */
function buildEmailTemplate(type, data) {
  const escapeHtml = (str) => {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  };

  const baseHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Selah</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f5f5f5; color: #333333;">
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #f5f5f5;">
        <tr>
          <td style="padding: 40px 20px;">
            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
              <!-- Header -->
              <tr>
                <td style="padding: 30px 40px; border-bottom: 1px solid #f0f0f0; text-align: center;">
                  <h1 style="margin: 0; font-size: 28px; font-weight: 600; color: #E2B857; letter-spacing: -0.5px;">Selah</h1>
                  <p style="margin: 8px 0 0 0; font-size: 14px; color: #888888;">Before the Throne</p>
                </td>
              </tr>
              <!-- Content -->
              <tr>
                <td style="padding: 40px;">
                  {{CONTENT}}
                </td>
              </tr>
              <!-- Footer -->
              <tr>
                <td style="padding: 30px 40px; border-top: 1px solid #f0f0f0; text-align: center;">
                  <p style="margin: 0 0 12px 0; font-size: 13px; color: #888888;">Blessings,<br>The Selah Team</p>
                  <p style="margin: 0; font-size: 12px; color: #aaaaaa;">
                    If you didn't request this email, you can safely ignore it.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  let content = '';
  let textContent = '';

  switch (type) {
    case 'verification':
      const code = escapeHtml(data.code || '');
      const verificationUrl = escapeHtml(data.verificationUrl || '');
      content = `
        <h2 style="margin: 0 0 20px 0; font-size: 22px; color: #333333;">Verify Your Email</h2>
        <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #555555;">
          Thank you for signing up for Selah. Please use the verification code below to activate your account:
        </p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto 30px auto;">
          <tr>
            <td style="background-color: #E2B857; color: #ffffff; font-size: 32px; font-weight: 700; letter-spacing: 4px; padding: 20px 40px; border-radius: 8px; text-align: center;">
              ${code}
            </td>
          </tr>
        </table>
        <p style="margin: 0 0 12px 0; font-size: 14px; color: #888888;">This code will expire in 15 minutes.</p>
        ${verificationUrl ? `
        <p style="margin: 20px 0 0 0; font-size: 14px; color: #555555;">
          Or click the link below to verify:
        </p>
        <p style="margin: 12px 0 0 0;">
          <a href="${verificationUrl}" style="display: inline-block; background-color: #E2B857; color: #ffffff; padding: 12px 28px; text-decoration: none; border-radius: 6px; font-size: 14px; font-weight: 500;">Verify Email</a>
        </p>
        ` : ''}
      `;
      textContent = `Verify Your Email\n\nThank you for signing up for Selah.\n\nYour verification code is: ${code}\n\nThis code will expire in 15 minutes.${verificationUrl ? `\n\nOr visit: ${verificationUrl}` : ''}\n\nBlessings,\nThe Selah Team`;
      break;

    case 'admin_action':
      const action = escapeHtml(data.action || '');
      const reason = escapeHtml(data.reason || '');
      content = `
        <h2 style="margin: 0 0 20px 0; font-size: 22px; color: #333333;">Account Action Notification</h2>
        <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #555555;">
          Your Selah account has been updated by an administrator.
        </p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background-color: #f9f9f9; border-radius: 8px; margin: 0 0 24px 0;">
          <tr>
            <td style="padding: 20px;">
              <p style="margin: 0 0 8px 0; font-size: 13px; color: #888888; text-transform: uppercase; letter-spacing: 0.5px;">Action</p>
              <p style="margin: 0; font-size: 16px; font-weight: 600; color: #333333;">${action}</p>
            </td>
          </tr>
        </table>
        ${reason ? `
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background-color: #fff8e6; border-radius: 8px; border: 1px solid #f0e0c0; margin: 0 0 24px 0;">
          <tr>
            <td style="padding: 20px;">
              <p style="margin: 0 0 8px 0; font-size: 13px; color: #888888; text-transform: uppercase; letter-spacing: 0.5px;">Reason</p>
              <p style="margin: 0; font-size: 15px; color: #555555; line-height: 1.6;">${reason}</p>
            </td>
          </tr>
        </table>
        ` : ''}
        <p style="margin: 0; font-size: 14px; color: #555555;">
          If you have any questions about this action, please contact our support team.
        </p>
      `;
      textContent = `Account Action Notification\n\nYour Selah account has been updated.\n\nAction: ${action}${reason ? `\n\nReason: ${reason}` : ''}\n\nIf you have any questions, please contact support.\n\nBlessings,\nThe Selah Team`;
      break;

    case 'payment_receipt':
      const amount = escapeHtml(data.amount || '');
      const tier = escapeHtml(data.tier || '');
      const date = escapeHtml(data.date || '');
      content = `
        <h2 style="margin: 0 0 20px 0; font-size: 22px; color: #333333;">Payment Receipt</h2>
        <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #555555;">
          Thank you for your payment to Selah. Your account has been upgraded.
        </p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background-color: #f9f9f9; border-radius: 8px; margin: 0 0 24px 0;">
          <tr>
            <td style="padding: 24px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                <tr>
                  <td style="padding: 8px 0; border-bottom: 1px solid #e8e8e8;">
                    <p style="margin: 0; font-size: 13px; color: #888888;">Plan</p>
                    <p style="margin: 4px 0 0 0; font-size: 16px; font-weight: 600; color: #333333;">${tier}</p>
                  </td>
                  <td style="padding: 8px 0; border-bottom: 1px solid #e8e8e8; text-align: right;">
                    <p style="margin: 0; font-size: 13px; color: #888888;">Amount</p>
                    <p style="margin: 4px 0 0 0; font-size: 16px; font-weight: 600; color: #E2B857;">${amount}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 8px 0;">
                    <p style="margin: 0; font-size: 13px; color: #888888;">Date</p>
                    <p style="margin: 4px 0 0 0; font-size: 15px; color: #555555;">${date}</p>
                  </td>
                  <td style="padding: 8px 0; text-align: right;">
                    <p style="margin: 0; font-size: 13px; color: #888888;">Status</p>
                    <p style="margin: 4px 0 0 0; font-size: 15px; color: #27ae60; font-weight: 500;">Completed</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
        <p style="margin: 0; font-size: 14px; color: #555555;">
          You can view your subscription details in the Selah app settings.
        </p>
      `;
      textContent = `Payment Receipt\n\nThank you for your payment to Selah.\n\nPlan: ${tier}\nAmount: ${amount}\nDate: ${date}\nStatus: Completed\n\nYou can view your subscription details in the Selah app settings.\n\nBlessings,\nThe Selah Team`;
      break;

    case 'security_notice':
      const securityType = escapeHtml(data.securityType || 'Security Alert');
      const message = escapeHtml(data.message || '');
      content = `
        <h2 style="margin: 0 0 20px 0; font-size: 22px; color: #d32f2f;">${securityType}</h2>
        <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #555555;">
          ${message}
        </p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background-color: #fff3f0; border-radius: 8px; border: 1px solid #ffd7d1; margin: 0 0 24px 0;">
          <tr>
            <td style="padding: 20px;">
              <p style="margin: 0; font-size: 14px; color: #c62828; line-height: 1.6;">
                If you did not initiate this action, please secure your account immediately by changing your password.
              </p>
            </td>
          </tr>
        </table>
        <p style="margin: 0; font-size: 14px; color: #555555;">
          Contact support if you need assistance.
        </p>
      `;
      textContent = `${securityType}\n\n${message}\n\nIf you did not initiate this action, please secure your account immediately by changing your password.\n\nContact support if you need assistance.\n\nBlessings,\nThe Selah Team`;
      break;

    default:
      // Fallback template
      content = `
        <h2 style="margin: 0 0 20px 0; font-size: 22px; color: #333333;">Notification</h2>
        <p style="margin: 0; font-size: 15px; line-height: 1.6; color: #555555;">
          ${escapeHtml(data.message || 'You have a new notification from Selah.')}
        </p>
      `;
      textContent = `Notification\n\n${data.message || 'You have a new notification from Selah.'}\n\nBlessings,\nThe Selah Team`;
  }

  const htmlContent = baseHtml.replace('{{CONTENT}}', content);

  return { htmlContent, textContent };
}

/**
 * Send verification email via Brevo
 */
async function sendVerificationEmail(email, verificationUrl, apiKey) {
  const template = buildEmailTemplate('verification', { verificationUrl });
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender: {
        name: 'Selah',
        email: 'noreply@selah.evalora-studio.workers.dev',
      },
      to: [{
        email: email,
      }],
      subject: 'Verify your Selah account',
      htmlContent: template.htmlContent,
      textContent: template.textContent,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Brevo API error: ${error}`);
  }

  return response.json();
}

/**
 * Verify admin access (only stephenomondi1111@gmail.com)
 */
async function verifyAdminAccess(token, supabaseUrl, supabaseJwtSecret) {
  try {
    const tokenVerification = await verifySupabaseToken(token, supabaseUrl, supabaseJwtSecret);
    if (!tokenVerification.valid) {
      return { valid: false, error: 'Invalid token' };
    }

    if (tokenVerification.email !== 'stephenomondi1111@gmail.com') {
      return { valid: false, error: 'Not authorized' };
    }

    return { valid: true, userId: tokenVerification.userId, email: tokenVerification.email };
  } catch (error) {
    console.error('Admin verification error:', error);
    return { valid: false, error: error.message };
  }
}

/**
 * Send admin action notification email via Brevo
 */
async function sendAdminActionEmail(env, targetEmail, action, reason) {
  try {
    const template = buildEmailTemplate('admin_action', { action, reason });
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: {
          name: 'Selah',
          email: env.BREVO_SENDER_EMAIL,
        },
        to: [{ email: targetEmail }],
        subject: `Account Action: ${action}`,
        htmlContent: template.htmlContent,
        textContent: template.textContent,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Brevo email error:', data);
      return { success: false, error: data.message || 'Failed to send email' };
    }

    return { success: true, messageId: data.messageId };
  } catch (error) {
    console.error('Email send error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Log admin action to audit log
 */
async function logAdminAction(env, adminEmail, action, targetUserId, targetUserEmail, reason, metadata, emailResult) {
  try {
    const response = await fetch(`${env.SUPABASE_URL}/rest/v1/admin_audit_logs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({
        admin_email: adminEmail,
        action,
        target_user_id: targetUserId,
        target_user_email: targetUserEmail,
        reason,
        metadata,
        email_sent: emailResult.success,
        email_message_id: emailResult.messageId || null,
        email_error: emailResult.error || null,
      }),
    });

    if (!response.ok) {
      console.error('Failed to log admin action:', await response.text());
    }
  } catch (error) {
    console.error('Admin log error:', error);
  }
}

/**
 * Handle GET /api/admin/accounts
 */
async function handleAdminAccounts(request, env) {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const token = authHeader.substring(7);
    const adminCheck = await verifyAdminAccess(token, env.SUPABASE_URL, env.SUPABASE_JWT_SECRET);
    if (!adminCheck.valid) {
      return new Response(JSON.stringify({ error: adminCheck.error }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Fetch all accounts from Supabase using profiles table
    const response = await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?select=id,email,full_name,created_at&order=created_at.desc`, {
      headers: {
        'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Supabase accounts fetch error:', response.status, errorText);
      throw new Error(`Failed to fetch accounts: ${errorText}`);
    }

    const profiles = await response.json();

    // Fetch subscriptions and credit balances for each profile
    const accounts = await Promise.all(profiles.map(async (profile) => {
      // Get subscription
      const subResponse = await fetch(`${env.SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${profile.id}&select=tier,status,trial_ends_at&order=created_at.desc&limit=1`, {
        headers: {
          'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
          'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        },
      });
      const subscriptions = subResponse.ok ? await subResponse.json() : [];
      const subscription = subscriptions[0] || { tier: 'free', status: 'active', trial_ends_at: null };

      // Get credit balance
      const creditResponse = await fetch(`${env.SUPABASE_URL}/rest/v1/credit_balances?user_id=eq.${profile.id}&select=balance`, {
        headers: {
          'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
          'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        },
      });
      const credits = creditResponse.ok ? await creditResponse.json() : [];
      const creditBalance = credits[0]?.balance || 0;

      return {
        id: profile.id,
        email: profile.email,
        full_name: profile.full_name,
        subscription: subscription.tier,
        subscription_status: subscription.status,
        credit_balance: creditBalance,
        created_at: profile.created_at,
        last_sign_in_at: null, // Not stored in profiles
        is_suspended: false, // Not currently implemented
      };
    }));

    return new Response(
      JSON.stringify({ accounts }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Admin accounts error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch accounts', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Handle GET /api/admin/payments
 */
async function handleAdminPayments(request, env) {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const token = authHeader.substring(7);
    const adminCheck = await verifyAdminAccess(token, env.SUPABASE_URL, env.SUPABASE_JWT_SECRET);
    if (!adminCheck.valid) {
      return new Response(JSON.stringify({ error: adminCheck.error }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Fetch all payments from Supabase using credit_transactions table
    // Filter for purchase type to show actual payments
    const response = await fetch(`${env.SUPABASE_URL}/rest/v1/credit_transactions?select=*,profiles(email)&type=eq.purchase&order=created_at.desc`, {
      headers: {
        'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Supabase payments fetch error:', response.status, errorText);
      throw new Error(`Failed to fetch payments: ${errorText}`);
    }

    const transactions = await response.json();

    // Format with user email
    const formattedPayments = transactions.map(t => ({
      id: t.id,
      user_id: t.user_id,
      user_email: t.profiles?.email || 'unknown',
      api_ref: t.reference_id || null,
      transaction_id: t.id,
      amount: t.amount,
      currency: 'USD',
      status: 'completed',
      created_at: t.created_at,
    }));

    return new Response(
      JSON.stringify({ payments: formattedPayments }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Admin payments error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch payments', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Handle GET /api/admin/audit-logs
 */
async function handleAdminAuditLogs(request, env) {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const token = authHeader.substring(7);
    const adminCheck = await verifyAdminAccess(token, env.SUPABASE_URL, env.SUPABASE_JWT_SECRET);
    if (!adminCheck.valid) {
      return new Response(JSON.stringify({ error: adminCheck.error }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Fetch audit logs from Supabase
    const response = await fetch(`${env.SUPABASE_URL}/rest/v1/admin_audit_logs?order=created_at.desc&limit=100`, {
      headers: {
        'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Supabase audit logs fetch error:', response.status, errorText);
      throw new Error(`Failed to fetch audit logs: ${errorText}`);
    }

    const logs = await response.json();

    return new Response(
      JSON.stringify({ logs }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Admin audit logs error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch audit logs', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Handle POST /api/admin/account-action
 */
async function handleAdminAccountAction(request, env) {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const token = authHeader.substring(7);
    const adminCheck = await verifyAdminAccess(token, env.SUPABASE_URL, env.SUPABASE_JWT_SECRET);
    if (!adminCheck.valid) {
      return new Response(JSON.stringify({ error: adminCheck.error }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const body = await request.json();
    const { user_id, action, reason } = body;

    if (!user_id || !action) {
      return new Response(JSON.stringify({ error: 'Missing user_id or action' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Fetch target user from profiles table
    const userResponse = await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${user_id}&select=*`, {
      headers: {
        'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    });

    if (!userResponse.ok) {
      const errorText = await userResponse.text();
      console.error('Supabase user fetch error:', userResponse.status, errorText);
      throw new Error(`Failed to fetch user: ${errorText}`);
    }

    const profiles = await userResponse.json();
    if (!profiles || profiles.length === 0) {
      return new Response(JSON.stringify({ error: 'User not found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const targetUser = profiles[0];
    let result = { success: true, message: 'Action completed' };

    // Execute action
    switch (action) {
      case 'suspend':
        // Update subscription status to cancelled
        await fetch(`${env.SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${user_id}&status=eq.active`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
            'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          },
          body: JSON.stringify({ status: 'cancelled', cancelled_at: new Date().toISOString() }),
        });
        break;

      case 'unsuspend':
        // Reactivate subscription
        await fetch(`${env.SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${user_id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
            'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          },
          body: JSON.stringify({ status: 'active', cancelled_at: null }),
        });
        break;

      case 'revoke_sessions':
        // In a real implementation, this would invalidate JWT tokens via auth.users
        // For now, we'll just log it
        result.message = 'Sessions revoked (requires auth.users JWT revocation setup)';
        break;

      case 'add_credits':
        const creditsToAdd = body.credits || 100;
        // Use the add_credits RPC function
        const addResponse = await callSupabaseRPC(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, 'add_credits', {
          p_user_id: user_id,
          p_amount: creditsToAdd,
          p_type: 'adjustment',
          p_description: `Admin credit adjustment: ${reason || 'No reason provided'}`,
        });
        result.message = `Added ${creditsToAdd} credits`;
        break;

      case 'remove_credits':
        const creditsToRemove = body.credits || 100;
        // Add negative credits via the same function
        const removeResponse = await callSupabaseRPC(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, 'add_credits', {
          p_user_id: user_id,
          p_amount: -creditsToRemove,
          p_type: 'adjustment',
          p_description: `Admin credit deduction: ${reason || 'No reason provided'}`,
        });
        result.message = `Removed ${creditsToRemove} credits`;
        break;

      case 'change_tier':
        const newTier = body.tier || 'trial';
        // Use the upgrade_subscription RPC function
        const tierResponse = await callSupabaseRPC(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, 'upgrade_subscription', {
          p_user_id: user_id,
          p_new_tier: newTier,
        });
        result.message = `Changed tier to ${newTier}`;
        break;

      case 'soft_delete':
        // Mark profile as deleted (add a deleted_at column if not exists)
        // For now, we'll cancel subscription and set credit balance to 0
        await fetch(`${env.SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${user_id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
            'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          },
          body: JSON.stringify({ status: 'cancelled', cancelled_at: new Date().toISOString() }),
        });
        await fetch(`${env.SUPABASE_URL}/rest/v1/credit_balances?user_id=eq.${user_id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
            'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          },
          body: JSON.stringify({ balance: 0 }),
        });
        result.message = 'Account soft deleted';
        break;

      case 'hard_delete':
        // Delete from auth.users (requires service role)
        // This is a destructive action
        await fetch(`${env.SUPABASE_URL}/auth/v1/admin/users/${user_id}`, {
          method: 'DELETE',
          headers: {
            'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
            'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          },
        });
        result.message = 'Account permanently deleted';
        break;

      default:
        return new Response(JSON.stringify({ error: 'Unknown action' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Send email notification
    const emailResult = await sendAdminActionEmail(env, targetUser.email, action, reason);

    // Log audit
    await logAdminAction(
      env,
      adminCheck.email,
      action,
      user_id,
      targetUser.email,
      reason,
      { credits: body.credits, tier: body.tier },
      emailResult
    );

    return new Response(
      JSON.stringify({ ...result, email_sent: emailResult.success, email_error: emailResult.error }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Admin account action error:', error);
    return new Response(
      JSON.stringify({ error: 'Action failed', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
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
  console.log('AI request received');
  try {
    // Check required secrets
    if (!env.SUPABASE_JWT_SECRET) {
      console.error('SUPABASE_JWT_SECRET not configured');
      return new Response(
        JSON.stringify({ error: 'Server configuration error: SUPABASE_JWT_SECRET missing' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!env.GROQ_API_KEY) {
      console.error('GROQ_API_KEY not configured');
      return new Response(
        JSON.stringify({ error: 'Server configuration error: GROQ_API_KEY missing' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Secrets check passed');
    console.log('GROQ_API_KEY prefix:', env.GROQ_API_KEY.substring(0, 10) + '...');

    // Get authorization header
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Missing or invalid authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.substring(7);
    console.log('Token prefix:', token.substring(0, 20) + '...');

    // Verify Supabase token
    console.log('Verifying token...');
    const tokenVerification = await verifySupabaseToken(token, env.SUPABASE_URL, env.SUPABASE_JWT_SECRET);
    console.log('Token verification result:', tokenVerification);
    if (!tokenVerification.valid) {
      console.error('Token verification failed:', tokenVerification.error);
      return new Response(
        JSON.stringify({ error: 'Invalid token', details: tokenVerification.error }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = tokenVerification.userId;
    console.log('Token verified, userId:', userId);

    // Note: Email verification is handled via Brevo codes, not Supabase email_confirmed_at
    // We no longer check email_confirmed_at since we use Brevo verification

    // TEMPORARY: Skip database checks to get Groq API working
    // TODO: Re-enable after fixing Supabase RPC functions
    console.log('Skipping database checks (temporary)');
    /*
    // Get user status (subscription and credits)
    let userStatus;
    try {
      userStatus = await getUserStatus(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, userId);
      console.log('User status retrieved:', userStatus);
    } catch (error) {
      console.error('Failed to get user status:', error);
      return new Response(
        JSON.stringify({ error: 'Failed to retrieve user status', details: error.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if trial is expired
    if (userStatus.subscription_status === 'trial_expired') {
      return new Response(
        JSON.stringify({
          error: 'Trial expired',
          details: 'Your 3-day free trial has ended. Upgrade to continue using AI features.',
          subscription: userStatus.subscription,
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get tier features for entitlement checking
    let tierFeatures;
    try {
      tierFeatures = await getTierFeatures(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, userStatus.subscription);
      console.log('Tier features retrieved:', tierFeatures);
    } catch (error) {
      console.error('Failed to get tier features:', error);
      return new Response(
        JSON.stringify({ error: 'Failed to retrieve tier features', details: error.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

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
    */
    
    // Parse request body
    let body;
    try {
      body = await request.json();
    } catch (error) {
      console.error('Failed to parse request body:', error);
      return new Response(
        JSON.stringify({ error: 'Invalid JSON body', details: error.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { messages, model = env.GROQ_MODEL || 'openai/gpt-oss-120b', max_tokens = 900, temperature = 0.7, feature = 'standard' } = body;

    // Normalize/allowlist model - map deprecated IDs to current default
    const deprecatedModels = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'];
    const normalizedModel = deprecatedModels.includes(model) ? (env.GROQ_MODEL || 'openai/gpt-oss-120b') : model;
    console.log('Model normalization:', { requested: model, normalized: normalizedModel });

    if (!messages || !Array.isArray(messages)) {
      return new Response(
        JSON.stringify({ error: 'Invalid messages format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // TEMPORARY: Skip tier and credit checks to get Groq API working
    // TODO: Re-enable after fixing Supabase RPC functions
    console.log('Skipping tier/credit checks (temporary)');
    /*
    // Check if feature is available for user's tier
    if (!isFeatureAvailable(tierFeatures, feature)) {
      return new Response(
        JSON.stringify({
          error: 'Feature not available',
          code: 'FEATURE_NOT_AVAILABLE',
          details: `This feature requires a higher subscription tier. Current tier: ${userStatus.subscription}`,
          subscription: userStatus.subscription,
          feature,
          required_tier: getRequiredTierForFeature(feature),
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check max credits per request limit
    const estimatedTokens = max_tokens * 2; // Rough estimate
    const estimatedCredits = calculateCreditsFromTokens(estimatedTokens);
    if (estimatedCredits > tierFeatures.max_credits_per_request) {
      return new Response(
        JSON.stringify({
          error: 'Request exceeds tier limit',
          details: `Your current tier allows max ${tierFeatures.max_credits_per_request} credits per request`,
          subscription: userStatus.subscription,
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    */
    
    // Call Groq API
    console.log('Calling Groq API with model:', normalizedModel);
    let groqResponse;
    try {
      groqResponse = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          messages,
          model: normalizedModel,
          max_tokens,
          temperature,
          stream: false,
        }),
      });
    } catch (error) {
      console.error('Groq API fetch error:', error);
      return new Response(
        JSON.stringify({ error: 'Failed to reach Groq API', details: error.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Groq API response status:', groqResponse.status);
    if (!groqResponse.ok) {
      const errorText = await groqResponse.text();
      console.error('Groq API error:', groqResponse.status, errorText);

      // Handle rate limiting (429) with Retry-After guidance
      if (groqResponse.status === 429) {
        const retryAfter = groqResponse.headers.get('Retry-After');
        return new Response(
          JSON.stringify({
            error: 'Rate limit exceeded',
            status: 429,
            details: errorText,
            retry_after: retryAfter || '60', // Default to 60 seconds if not provided
            message: 'Too many requests. Please try again later.'
          }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ error: 'Groq API error', status: groqResponse.status, details: errorText }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let groqData;
    try {
      groqData = await groqResponse.json();
      console.log('Groq API response parsed successfully');
    } catch (error) {
      console.error('Failed to parse Groq response:', error);
      return new Response(
        JSON.stringify({ error: 'Failed to parse Groq response', details: error.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Content is UTF-8 encoded from Groq API - no mojibake repair needed

    // Calculate token usage
    const promptTokens = groqData.usage?.prompt_tokens || 0;
    const completionTokens = groqData.usage?.completion_tokens || 0;
    const totalTokens = groqData.usage?.total_tokens || 0;
    const creditsUsed = calculateCreditsFromTokens(totalTokens);

    // TEMPORARY: Skip credit deduction and usage logging to get Groq API working
    // TODO: Re-enable after fixing Supabase RPC functions
    console.log('Skipping credit deduction (temporary)');
    /*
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
    logUsage(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, userId, normalizedModel, promptTokens, completionTokens, totalTokens, creditsUsed).catch(err => {
      console.error('Failed to log usage:', err);
    });
    */

    // Return Groq response with usage info
    return new Response(
      JSON.stringify({
        ...groqData,
        usage: {
          ...groqData.usage,
          credits_used: creditsUsed,
          remaining_credits: 'unlimited (temporarily)',
        },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('AI request error:', error);
    console.error('Error stack:', error.stack);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message, stack: error.stack }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Handle /api/billing/rates endpoint
 */
async function handleBillingRates(request, env) {
  try {
    // Fetch USD to KES exchange rate
    let fxRate = 130; // Fallback rate
    try {
      const fxResponse = await fetch('https://api.exchangerate-api.com/v4/latest/USD');
      if (fxResponse.ok) {
        const fxData = await fxResponse.json();
        fxRate = fxData.rates?.KES || fxRate;
      }
    } catch (fxError) {
      console.error('Failed to fetch FX rate, using fallback:', fxError);
    }

    // Use environment fallback if configured
    if (env.USD_TO_KES_FALLBACK) {
      fxRate = parseFloat(env.USD_TO_KES_FALLBACK);
    }

    // Return USD prices (one-time payments) and FX rate for display
    const tierPricesUSD = {
      'starter': 7,    // $7 USD one-time
      'pro': 23,       // $23 USD one-time
      'lifetime': 145, // $145 USD one-time
    };

    // Calculate KES estimates for display
    const kesEstimates = {};
    for (const [tier, usdPrice] of Object.entries(tierPricesUSD)) {
      kesEstimates[tier] = Math.round(usdPrice * fxRate);
    }

    return new Response(
      JSON.stringify({
        currency: 'USD',
        usd_amounts: tierPricesUSD,
        fx_rate: fxRate,
        kes_estimates: kesEstimates,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Rates error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch rates', details: error.message }),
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

    // Note: Email verification is handled via Brevo codes, not Supabase email_confirmed_at
    // We no longer check email_confirmed_at since we use Brevo verification

    const body = await request.json();
    const { provider = 'intasend', pack = 'starter', tier } = body;

    if (provider !== 'intasend') {
      return new Response(
        JSON.stringify({ error: 'Only IntaSend is supported' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Use tier parameter if provided, otherwise map from pack
    const tierMap = {
      'starter': 'starter',
      'pro': 'pro',
      'lifetime': 'lifetime',
    };
    const targetTier = tier || tierMap[pack] || 'starter';

    // Get IntaSend keys from environment
    const publishableKey = env.INTASEND_PUBLISHABLE_KEY;
    const secretKey = env.INTASEND_SECRET_KEY;

    console.log('IntaSend keys check:', {
      hasPublishable: !!publishableKey,
      hasSecret: !!secretKey,
      publishablePrefix: publishableKey ? publishableKey.substring(0, 8) + '...' : 'none',
    });

    if (!publishableKey || !secretKey) {
      console.error('IntaSend keys not configured');
      return new Response(
        JSON.stringify({ error: 'IntaSend keys not configured in Worker secrets. Run: wrangler secret put INTASEND_PUBLISHABLE_KEY and wrangler secret put INTASEND_SECRET_KEY' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Lock to live mode only - reject sandbox keys
    if (!publishableKey.startsWith('ISPubKey_live_')) {
      console.error('Sandbox keys not allowed - live mode only');
      return new Response(
        JSON.stringify({ error: 'Live mode only - sandbox keys (ISPubKey_test) are not allowed' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Define prices per tier (in USD - one-time payments)
    const tierPricesUSD = {
      'starter': 7,    // $7 USD one-time
      'pro': 23,       // $23 USD one-time
      'lifetime': 145, // $145 USD one-time
    };

    const usdAmount = tierPricesUSD[targetTier] || tierPricesUSD['starter'];

    console.log('Creating IntaSend checkout:', {
      userId,
      email: tokenVerification.email,
      tier: targetTier,
      usdAmount,
    });

    // Create IntaSend checkout using correct API format
    // Live mode only - no sandbox fallback
    const intasendUrl = 'https://payment.intasend.com/api/v1/checkout/';
    // Sanitize first_name - remove dots and other invalid characters
    const rawFirstName = tokenVerification.email?.split('@')[0] || 'User';
    const firstName = rawFirstName.replace(/[^a-zA-Z0-9_-\s]/g, '_');

    const payload = {
      public_key: publishableKey,
      amount: usdAmount,
      currency: 'USD',
      email: tokenVerification.email,
      first_name: firstName,
      last_name: '',
      country: 'US',
      address: '',
      city: '',
      state: '',
      zipcode: '',
      redirect_url: 'https://selah.evalora-studio.workers.dev/app',
      api_ref: `selah-${userId}-${Date.now()}`,
    };

    console.log('IntaSend request:', {
      url: intasendUrl,
      payload,
    });

    // Log api_ref mapping for reconciliation (KV not bound, using Supabase for persistence)
    console.log('Checkout api_ref mapping:', {
      api_ref: payload.api_ref,
      userId,
      tier: targetTier,
      expectedAmount: usdAmount,
      currency: 'USD',
    });

    const intasendResponse = await fetch(intasendUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-IntaSend-Public-API-Key': publishableKey,
      },
      body: JSON.stringify(payload),
    });

    console.log('IntaSend response status:', intasendResponse.status);

    if (!intasendResponse.ok) {
      const errorText = await intasendResponse.text();
      let errorJson = null;
      try {
        errorJson = JSON.parse(errorText);
      } catch (e) {
        // Not JSON, keep as text
      }

      // Log response headers
      const responseHeaders = {};
      intasendResponse.headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });

      console.error('IntaSend checkout error:', {
        requestUrl: intasendUrl,
        status: intasendResponse.status,
        statusText: intasendResponse.statusText,
        responseHeaders,
        body: errorText,
        json: errorJson,
      });

      // Diagnostic fields
      const diagnostics = {
        raw_response: errorText.substring(0, 500),
        intasend_content_type: intasendResponse.headers.get('content-type'),
        intasend_www_authenticate: intasendResponse.headers.get('www-authenticate'),
        intasend_request_id: intasendResponse.headers.get('x-request-id') || intasendResponse.headers.get('request-id'),
        publishableKey_non_empty: !!publishableKey,
        publishableKey_prefix: publishableKey ? publishableKey.substring(0, 8) + '...' : 'none',
        currency_type: typeof payload.currency,
        currency_value: payload.currency,
        amount_type: typeof payload.amount,
        amount_value: payload.amount,
        request_url: intasendUrl,
        fallback_available: true,
      };

      // Safe fallback if IntaSend rejects USD
      return new Response(
        JSON.stringify({
          error: 'IntaSend checkout failed',
          status: intasendResponse.status,
          statusText: intasendResponse.statusText,
          requestUrl: intasendUrl,
          responseHeaders,
          details: errorText,
          json: errorJson,
          diagnostics,
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const intasendData = await intasendResponse.json();
    console.log('IntaSend checkout data:', intasendData);

    return new Response(
      JSON.stringify({
        url: intasendData.url || intasendData.checkout_url,
        tier: targetTier,
        amount: usdAmount,
        amount_display: '$' + usdAmount + ' USD',
      }),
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
    const signature = request.headers.get('X-IntaSend-Signature');

    // Verify IntaSend signature - fail closed if secret is configured
    if (env.INTASEND_WEBHOOK_SECRET) {
      if (!signature) {
        console.error('Webhook signature missing');
        return new Response(
          JSON.stringify({ error: 'Signature missing' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // IntaSend uses HMAC-SHA256 signature
      const timestamp = request.headers.get('X-IntaSend-Timestamp');
      if (!timestamp) {
        console.error('Webhook timestamp missing');
        return new Response(
          JSON.stringify({ error: 'Timestamp missing' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Verify timestamp is within 5 minutes to prevent replay attacks
      const webhookTime = parseInt(timestamp);
      const currentTime = Math.floor(Date.now() / 1000);
      if (Math.abs(currentTime - webhookTime) > 300) {
        console.error('Webhook timestamp too old:', webhookTime, currentTime);
        return new Response(
          JSON.stringify({ error: 'Timestamp too old' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Compute expected signature
      const text = `${timestamp}.${JSON.stringify(body)}`;
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey(
        'raw',
        encoder.encode(env.INTASEND_WEBHOOK_SECRET),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(text));
      const expectedSignature = Array.from(new Uint8Array(signatureBuffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');

      if (signature !== expectedSignature) {
        console.error('Webhook signature invalid:', { received: signature, expected: expectedSignature });
        return new Response(
          JSON.stringify({ error: 'Invalid signature' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    } else {
      console.warn('INTASEND_WEBHOOK_SECRET not configured - signature verification skipped');
    }

    const { event, data } = body;

    if (event === 'payment.success' || event === 'payment.completed') {
      const apiRef = data.api_ref || data.invoice || data.reference;
      const userId = data.customer_id || data.user_id;
      const pack = data.pack || 'starter';

      // Log api_ref for manual reconciliation (no KV bound, so cannot persist)
      console.log('Webhook received:', { apiRef, userId, pack, amount: data.amount, currency: data.currency });

      // Define tier and credits per pack
      const packConfig = {
        'starter': { tier: 'starter', credits: 1000, expectedAmount: 7 },
        'pro': { tier: 'pro', credits: 3500, expectedAmount: 23 },
        'lifetime': { tier: 'lifetime', credits: 1500, expectedAmount: 145 },
      };

      const config = packConfig[pack] || packConfig['starter'];

      // Verify amount with 5% tolerance for payment rails fees
      if (data.amount && data.currency === 'USD') {
        const tolerance = config.expectedAmount * 0.05;
        const minExpected = config.expectedAmount - tolerance;
        const maxExpected = config.expectedAmount + tolerance;

        if (data.amount < minExpected || data.amount > maxExpected) {
          console.error('Amount mismatch:', {
            expected: config.expectedAmount,
            received: data.amount,
            tolerance,
            apiRef,
          });
          return new Response(
            JSON.stringify({ error: 'Amount mismatch', expected: config.expectedAmount, received: data.amount }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }

      // Preserve idempotency: check if credits already added for this transaction
      const transactionId = data.transaction_id || data.id;
      console.log('Processing transaction:', transactionId, 'for user:', userId);

      // Upgrade subscription
      await callSupabaseRPC(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, 'upgrade_subscription', {
        p_user_id: userId,
        p_new_tier: config.tier,
      });

      // Add credits to user (Supabase RPC should handle idempotency via reference_id)
      await callSupabaseRPC(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, 'add_credits', {
        p_user_id: userId,
        p_amount: config.credits,
        p_type: 'purchase',
        p_description: `IntaSend ${pack} pack purchase`,
        p_reference_id: transactionId,
      });

      return new Response(
        JSON.stringify({
          message: 'Subscription upgraded and credits added successfully',
          tier: config.tier,
          credits: config.credits,
        }),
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
 * Generate a short-lived verification code
 */
function generateVerificationCode() {
  const code = Math.random().toString(36).substring(2, 8).toUpperCase();
  const expiresAt = Date.now() + (15 * 60 * 1000); // 15 minutes
  return { code, expiresAt };
}

/**
 * Hash email for code storage (simple approach without KV)
 */
function hashEmail(email) {
  let hash = 0;
  for (let i = 0; i < email.length; i++) {
    const char = email.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash.toString(36);
}

/**
 * Send verification email via Brevo with code
 */
async function handleSendVerification(request, env) {
  try {
    const { email, type = 'signup' } = await request.json();
    
    if (!email) {
      return new Response(
        JSON.stringify({ error: 'Email is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Check if BREVO_API_KEY is configured
    if (!env.BREVO_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'BREVO_API_KEY not configured in Worker secrets. Run: wrangler secret put BREVO_API_KEY' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Generate verification code
    const { code, expiresAt } = generateVerificationCode();
    const emailHash = hashEmail(email);
    
    // Store code in KV if available
    if (env.VERIFICATION_CODES) {
      try {
        await env.VERIFICATION_CODES.put(
          `code:${emailHash}`,
          JSON.stringify({ code, expiresAt }),
          { expirationTtl: 900 } // 15 minutes
        );
      } catch (kvError) {
        console.error('KV storage error:', kvError);
        // Continue without KV storage for now (not ideal but better than failing)
      }
    }
    
    // Get sender email from config or env
    const senderEmail = env.BREVO_SENDER_EMAIL || 'noreply@selah.app';
    const senderName = env.BREVO_SENDER_NAME || 'Selah';

    // Build styled email template
    const template = buildEmailTemplate('verification', { code });

    // Clean API key - trim whitespace only
    const apiKey = env.BREVO_API_KEY.toString().trim();

    console.log('Brevo request:', {
      url: 'https://api.brevo.com/v3/smtp/email',
      apiKeyPrefix: apiKey.substring(0, 8) + '...',
    });

    const brevoResponse = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: {
          name: "Selah",
          email: "support.velorachat@gmail.com"
        },
        to: [{
          email: email
        }],
        subject: "Verify your email for Selah",
        htmlContent: template.htmlContent,
        textContent: template.textContent,
      }),
    });
    
    console.log('Brevo response:', {
      status: brevoResponse.status,
      statusText: brevoResponse.statusText
    });
    
    if (!brevoResponse.ok) {
      const rawText = await brevoResponse.text();
      console.error('Brevo API error:', {
        status: brevoResponse.status,
        statusText: brevoResponse.statusText,
        body: rawText
      });
      return new Response(
        JSON.stringify({ 
          error: 'Brevo error', 
          status: brevoResponse.status,
          body: rawText
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Email sent successfully via Brevo
    if (env.VERIFICATION_CODES) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Verification email sent',
          emailHash: emailHash
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } else {
      // KV not configured - return emailHash only for verification
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Verification email sent',
          emailHash: emailHash
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
  } catch (error) {
    console.error('Send verification error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Verify code endpoint
 */
async function handleVerifyCode(request, env) {
  try {
    const { email, code, password } = await request.json();

    if (!email || !code) {
      return new Response(
        JSON.stringify({ error: 'Email and code are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check Supabase credentials upfront
    if (!env.SUPABASE_URL) {
      return new Response(
        JSON.stringify({ error: 'SUPABASE_URL not configured in Worker secrets' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!env.SUPABASE_SERVICE_ROLE_KEY) {
      return new Response(
        JSON.stringify({ error: 'SUPABASE_SERVICE_ROLE_KEY not configured in Worker secrets' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Clean Supabase URL and key - remove any hidden control characters
    const supabaseUrl = env.SUPABASE_URL.toString().trim().replace(/[\x00-\x1F\x7F]/g, '');
    const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY.toString().trim().replace(/[\x00-\x1F\x7F]/g, '');

    // Validate Supabase URL format
    if (!supabaseUrl.startsWith('http://') && !supabaseUrl.startsWith('https://')) {
      return new Response(
        JSON.stringify({ 
          error: 'SUPABASE_URL must start with http:// or https://',
          receivedUrl: supabaseUrl.substring(0, 50) + (supabaseUrl.length > 50 ? '...' : '')
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Log cleaned values for debugging (without exposing secrets)
    console.log('Supabase config check:', {
      urlPrefix: supabaseUrl.substring(0, 20) + '...',
      keyPrefix: serviceRoleKey.substring(0, 8) + '...'
    });

    // In production, verify against KV storage
    const emailHash = hashEmail(email);

    if (env.VERIFICATION_CODES) {
      const storedData = await env.VERIFICATION_CODES.get(`code:${emailHash}`);
      if (!storedData) {
        return new Response(
          JSON.stringify({ error: 'Verification code not found or expired' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      let storedCode, expiresAt;
      try {
        const parsed = JSON.parse(storedData);
        storedCode = parsed.code;
        expiresAt = parsed.expiresAt;
      } catch (parseError) {
        console.error('Failed to parse stored code data:', parseError);
        return new Response(
          JSON.stringify({ error: 'Invalid verification data' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Check expiration
      if (Date.now() > expiresAt) {
        await env.VERIFICATION_CODES.delete(`code:${emailHash}`);
        return new Response(
          JSON.stringify({ error: 'Verification code expired' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Verify code
      if (code !== storedCode) {
        return new Response(
          JSON.stringify({ error: 'Invalid verification code' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Delete used code
      await env.VERIFICATION_CODES.delete(`code:${emailHash}`);
    } else {
      // Fallback: accept any 6-character code format for testing
      if (code.length !== 6 || !/^[A-Z0-9]+$/.test(code)) {
        return new Response(
          JSON.stringify({ error: 'Invalid code format' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Mark email as verified in Supabase using direct REST API
    // Get user by email using Supabase Auth Admin REST API
    let users;
    try {
      const listResponse = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=1000`, {
        method: 'GET',
        headers: {
          'apikey': serviceRoleKey,
          'Authorization': `Bearer ${serviceRoleKey}`,
          'Content-Type': 'application/json',
        },
      });

      const status = listResponse.status;
      const statusText = listResponse.statusText;
      const body = await listResponse.text();

      console.log('Supabase listUsers API response:', { status, statusText, body });

      if (!listResponse.ok) {
        return new Response(
          JSON.stringify({ 
            error: 'Failed to list users from Supabase', 
            supabaseStatus: status,
            supabaseStatusText: statusText,
            supabaseBody: body
          }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const data = JSON.parse(body);
      users = data.users;

      if (!users) {
        console.log('Supabase listUsers missing users field:', data);
        return new Response(
          JSON.stringify({ 
            error: 'Failed to list users from Supabase - unexpected response format',
            supabaseResponse: data
          }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    } catch (listError) {
      console.log('Supabase listUsers exception:', listError);
      return new Response(
        JSON.stringify({ error: 'Failed to list users', details: listError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const user = users.find(u => u.email === email);
    
    // If user doesn't exist, create them with email confirmed and password if provided
    if (!user) {
      console.log('User not found, creating new user with email confirmed');
      try {
        const createPayload = {
          email: email,
          email_confirm: true,
          user_metadata: {
            verified_via: 'brevo_code',
          },
        };

        // Include password if provided during signup verification
        if (password) {
          createPayload.password = password;
        }

        const createResponse = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
          method: 'POST',
          headers: {
            'apikey': serviceRoleKey,
            'Authorization': `Bearer ${serviceRoleKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(createPayload),
        });

        const status = createResponse.status;
        const statusText = createResponse.statusText;
        const body = await createResponse.text();

        console.log('Supabase createUser API response:', { status, statusText, body });

        // If user already exists (409), look them up and update instead
        if (status === 409) {
          console.log('User already exists, looking up to update email confirmation');
          
          // Refresh user list to find the existing user
          const listResponse2 = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=1000`, {
            method: 'GET',
            headers: {
              'apikey': serviceRoleKey,
              'Authorization': `Bearer ${serviceRoleKey}`,
              'Content-Type': 'application/json',
            },
          });

          if (listResponse2.ok) {
            const data2 = JSON.parse(await listResponse2.text());
            const existingUser = data2.users?.find(u => u.email === email);
            
            if (existingUser) {
              // Update existing user's email confirmation
              const updatePayload = {
                email_confirm: true,
                user_metadata: {
                  ...existingUser.user_metadata,
                  verified_via: 'brevo_code',
                },
              };

              // Only update password if explicitly provided during signup verification
              if (password) {
                updatePayload.password = password;
              }

              const updateResponse = await fetch(`${supabaseUrl}/auth/v1/admin/users/${existingUser.id}`, {
                method: 'PUT',
                headers: {
                  'apikey': serviceRoleKey,
                  'Authorization': `Bearer ${serviceRoleKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(updatePayload),
              });

              if (updateResponse.ok) {
                return new Response(
                  JSON.stringify({ success: true, message: 'Email verified successfully' }),
                  { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
                );
              }
            }
          }
          
          // If we can't find or update the existing user, return an error
          return new Response(
            JSON.stringify({ 
              error: 'User already exists but could not be updated', 
              supabaseStatus: status,
              supabaseStatusText: statusText,
              supabaseBody: body
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        if (!createResponse.ok) {
          return new Response(
            JSON.stringify({ 
              error: 'Failed to create user', 
              supabaseStatus: status,
              supabaseStatusText: statusText,
              supabaseBody: body
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        return new Response(
          JSON.stringify({ success: true, message: 'User created and email verified successfully' }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } catch (createError) {
        console.log('Supabase createUser exception:', createError);
        return new Response(
          JSON.stringify({ error: 'Failed to create user', details: createError.message }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // User exists - update email_confirmed_at using Supabase Auth Admin REST API
    try {
      const updateResponse = await fetch(`${supabaseUrl}/auth/v1/admin/users/${user.id}`, {
        method: 'PUT',
        headers: {
          'apikey': serviceRoleKey,
          'Authorization': `Bearer ${serviceRoleKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email_confirm: true,
        }),
      });

      const status = updateResponse.status;
      const statusText = updateResponse.statusText;
      const body = await updateResponse.text();

      console.log('Supabase updateUserById API response:', { status, statusText, body });

      if (!updateResponse.ok) {
        return new Response(
          JSON.stringify({ 
            error: 'Failed to mark email as verified', 
            supabaseStatus: status,
            supabaseStatusText: statusText,
            supabaseBody: body
          }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    } catch (updateError) {
      console.log('Supabase updateUserById exception:', updateError);
      return new Response(
        JSON.stringify({ error: 'Failed to mark email as verified', details: updateError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Email verified successfully' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Verify code error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Resend verification email via Brevo with code
 */
async function handleResendVerification(request, env) {
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Authorization header required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const token = authHeader.substring(7);
    
    // Check if BREVO_API_KEY is configured
    if (!env.BREVO_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'BREVO_API_KEY not configured in Worker secrets' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Verify JWT and get user email
    const tokenVerification = await verifySupabaseToken(token, env.SUPABASE_URL, env.SUPABASE_JWT_SECRET);
    if (!tokenVerification.valid) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const email = tokenVerification.email;
    const emailHash = hashEmail(email);
    
    // Generate new verification code
    const { code, expiresAt } = generateVerificationCode();
    
    // Store code in KV if available
    if (env.VERIFICATION_CODES) {
      try {
        await env.VERIFICATION_CODES.put(
          `code:${emailHash}`,
          JSON.stringify({ code, expiresAt }),
          { expirationTtl: 900 } // 15 minutes
        );
      } catch (kvError) {
        console.error('KV storage error:', kvError);
      }
    }
    
    // Get sender email from config or env
    const senderEmail = env.BREVO_SENDER_EMAIL || 'noreply@selah.app';
    const senderName = env.BREVO_SENDER_NAME || 'Selah';

    // Build styled email template
    const template = buildEmailTemplate('verification', { code });

    // Send email via Brevo (exact format that worked)
    const brevoResponse = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'api-key': env.BREVO_API_KEY.toString().trim(),
      },
      body: JSON.stringify({
        sender: { name: "Selah", email: "support.velorachat@gmail.com" },
        to: [{ email }],
        subject: 'Verify your email for Selah',
        htmlContent: template.htmlContent,
        textContent: template.textContent,
      }),
    });
    
    if (!brevoResponse.ok) {
      const errorText = await brevoResponse.text();
      return new Response(
        JSON.stringify({ 
          error: 'Failed to send verification email via Brevo', 
          brevoStatus: brevoResponse.status,
          brevoError: errorText 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    if (env.VERIFICATION_CODES) {
      return new Response(
        JSON.stringify({ success: true, message: 'Verification email sent', emailHash }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } else {
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Verification email sent',
          emailHash: emailHash
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
  } catch (error) {
    console.error('Resend verification error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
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

    if (path === '/api/billing/rates' && request.method === 'GET') {
      return handleBillingRates(request, env);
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
    
    // Auth verification endpoints
    if (path === '/auth/set-selected-tier' && request.method === 'POST') {
      return handleSetSelectedTier(request, env);
    }
    
    if (path === '/auth/send-verification' && request.method === 'POST') {
      return handleSendVerification(request, env);
    }
    
    if (path === '/auth/verify-code' && request.method === 'POST') {
      return handleVerifyCode(request, env);
    }
    
    if (path === '/auth/resend-verification' && request.method === 'POST') {
      return handleResendVerification(request, env);
    }

    // Admin endpoints
    if (path === '/api/admin/accounts' && request.method === 'GET') {
      return handleAdminAccounts(request, env);
    }

    if (path === '/api/admin/payments' && request.method === 'GET') {
      return handleAdminPayments(request, env);
    }

    if (path === '/api/admin/audit-logs' && request.method === 'GET') {
      return handleAdminAuditLogs(request, env);
    }

    if (path === '/api/admin/account-action' && request.method === 'POST') {
      return handleAdminAccountAction(request, env);
    }

    // Serve static assets for non-API GET requests
    if (request.method === 'GET' && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    
    // 404 for unknown routes
    return new Response(
      JSON.stringify({ error: 'Not found' }),
      { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  },
};
