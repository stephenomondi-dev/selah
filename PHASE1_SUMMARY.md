# Phase 1 Summary: Supabase Schema & Cloudflare Worker

## Files Created

### Supabase Configuration
1. **`supabase/schema.sql`** (7,591 bytes)
   - Complete database schema for Selah
   - Tables: profiles, subscriptions, credit_balances, usage_logs, credit_transactions
   - RPC functions: deduct_credits, add_credits, get_user_status
   - Row Level Security (RLS) policies
   - Triggers for user signup

2. **`supabase/SETUP.md`** (4,910 bytes)
   - Step-by-step Supabase setup guide
   - Instructions for creating project, running schema, configuring auth
   - Troubleshooting section
   - Required credentials list

### Cloudflare Worker
3. **`cloudflare-worker/wrangler.toml`** (606 bytes)
   - Cloudflare Worker configuration
   - Route configuration for API endpoints
   - Environment variable placeholders

4. **`cloudflare-worker/src/index.js`** (9,761 bytes)
   - Main Worker code
   - `/api/ai` endpoint: AI requests with Supabase auth and credit deduction
   - `/api/billing/webhook` endpoint: Placeholder for Lemon Squeezy webhooks
   - CORS handling
   - Supabase JWT verification
   - Token-to-credit calculation

5. **`cloudflare-worker/README.md`** (6,599 bytes)
   - Cloudflare Worker deployment guide
   - Secret configuration instructions
   - Testing procedures
   - Troubleshooting section
   - Architecture overview

6. **`cloudflare-worker/package.json`** (422 bytes)
   - NPM package configuration for Cloudflare Worker
   - Scripts for dev, deploy, and tail

## Exact Secret Names Required

### Cloudflare Worker Secrets (set via `wrangler secret put <NAME>`)

1. **`SUPABASE_URL`**
   - Source: Supabase Project Settings → API → Project URL
   - Example: `https://xyz.supabase.co`
   - Required: Yes

2. **`SUPABASE_ANON_KEY`**
   - Source: Supabase Project Settings → API → anon/public key
   - Example: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`
   - Required: Yes

3. **`SUPABASE_SERVICE_ROLE_KEY`**
   - Source: Supabase Project Settings → API → service_role key
   - Example: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`
   - Required: Yes
   - ⚠️ Never expose in client code

4. **`SUPABASE_JWT_SECRET`**
   - Source: Supabase Project Settings → API → JWT Secret
   - Example: `your-jwt-secret-here`
   - Required: Yes
   - ⚠️ Never expose in client code

5. **`GROQ_API_KEY`**
   - Source: [console.groq.com](https://console.groq.com) → API Keys
   - Example: `gsk_...`
   - Required: Yes
   - ⚠️ Never expose in client code

6. **`LEMON_SQUEEZY_WEBHOOK_SECRET`**
   - Source: Lemon Squeezy webhook configuration (Phase 2)
   - Example: `your-webhook-signing-secret`
   - Required: No (optional for Phase 1, placeholder implementation)

## Architecture Overview

```
┌─────────────────┐
│   React App     │
│  (Phase 2)      │
└────────┬────────┘
         │ Supabase JWT
         ▼
┌─────────────────────────────────┐
│   Cloudflare Worker             │
│   - /api/ai                    │
│   - /api/billing/webhook       │
└────────┬────────────────────────┘
         │
    ┌────┴────┐
    ▼         ▼
┌─────────┐ ┌──────────┐
│  Groq   │ │ Supabase │
│  API    │ │          │
└─────────┘ │ - Auth   │
            │ - Credits│
            │ - Usage  │
            └──────────┘
```

## Database Schema

### Tables
- **profiles**: User profiles extending auth.users
- **subscriptions**: User subscription tiers (free, starter, pro, lifetime)
- **credit_balances**: User credit balances
- **usage_logs**: AI usage tracking (tokens, credits used)
- **credit_transactions**: Credit transactions (purchases, usage, refunds)

### RPC Functions
- **deduct_credits(user_id, credits_to_deduct)**: Atomic credit deduction
- **add_credits(user_id, amount, type, description, reference_id)**: Add credits
- **get_user_status(user_id)**: Get subscription and credit info

### Subscription Tiers
- **free**: 100 initial credits, no recurring
- **starter**: Monthly credits, recurring
- **pro**: Higher monthly credits, recurring
- **lifetime**: One-time purchase, unlimited access

## Credit Calculation

- **Formula**: 1 credit per 1,000 tokens
- **Example**: 60 tokens = 1 credit, 1,500 tokens = 2 credits
- **Deduction**: Atomic via PostgreSQL transaction
- **Logging**: All usage logged to `usage_logs` table

## Testing Checklist

Before proceeding to Phase 2, verify:

- [ ] Supabase project created
- [ ] SQL schema executed successfully
- [ ] User signup creates profile with 100 initial credits
- [ ] RPC functions test successfully in SQL Editor
- [ ] Cloudflare Worker deployed
- [ ] All secrets configured in Worker
- [ ] `/api/ai` endpoint returns valid response with JWT
- [ ] Credit deduction works atomically
- [ ] Usage logs appear in Supabase
- [ ] CORS headers work correctly

## Next Steps (Phase 2)

Once Phase 1 is verified:

1. **Frontend Refactor**
   - Remove client-side API key inputs from SettingsModal
   - Remove `key` chunk from build
   - Wire ChatModal to call `/api/ai` instead of direct Groq
   - Add Supabase auth integration (@supabase/supabase-js)

2. **Landing Page**
   - Create `/` landing page with value proposition
   - Add tier comparison table
   - Add sign-in/subscribe CTAs
   - Configure routing: `/` for landing, `/app` for authenticated users

3. **Install Button**
   - Move InstallButton to SettingsModal or footer
   - Keep beforeinstallprompt logic
   - Keep iOS Safari fallback

4. **Authentication Flow**
   - Implement Supabase sign-in/sign-up
   - Handle session management
   - Redirect authenticated users to `/app`

## Files to Upload to GitHub

From this phase, upload:
1. `supabase/schema.sql`
2. `supabase/SETUP.md`
3. `cloudflare-worker/wrangler.toml`
4. `cloudflare-worker/src/index.js`
5. `cloudflare-worker/README.md`
6. `cloudflare-worker/package.json`
7. `PHASE1_SUMMARY.md` (this file)

**Do NOT upload**: Any secret values, `package-lock.json` (if unchanged), or temporary test files.
