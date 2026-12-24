# Phase 2C Summary: Supabase Schema & Cloudflare Worker Tier Gating

## Files Modified

### Supabase Schema
1. **`supabase/schema.sql`** (MODIFIED)
   - Added `free_trial` to subscription_tier enum
   - Added `trial_ends_at` column to subscriptions table
   - Updated handle_new_user trigger to create 3-day free trial
   - Added `tier_features` table with entitlements per tier
   - Added `upgrade_subscription` RPC function
   - Updated `get_user_status` RPC to include trial status and expiration check
   - Added grant for `upgrade_subscription` RPC

### Cloudflare Worker
2. **`cloudflare-worker/src/index.js`** (MODIFIED)
   - Added `getTierFeatures` function to fetch tier entitlements
   - Added `isFeatureAvailable` function to check feature access
   - Updated `/api/ai` endpoint with strict tier gating:
     - Checks trial expiration (403 if expired)
     - Checks feature availability against tier (403 if locked)
     - Checks max credits per request limit (403 if exceeded)
     - Returns detailed error messages for upgrade prompts
   - Updated `/api/billing/checkout` endpoint:
     - Returns credit amounts per pack (starter: 1000, pro: 3500, lifetime: 1500)
     - Includes metadata in checkout URL
   - Updated `/api/webhooks/intasend` endpoint:
     - Upgrades subscription on payment
     - Adds correct credits based on pack purchased
     - Support for starter, pro, and lifetime packs

### Cloudflare Worker Config
3. **`cloudflare-worker/wrangler.toml`** (MODIFIED)
   - Updated secret reference from LEMON_SQUEEZY_WEBHOOK_SECRET to INTASEND_WEBHOOK_SECRET

### Manifest Fix
4. **`public/manifest.json`** (MODIFIED)
   - Fixed favicon path from `/selah/favicon.svg` to `/favicon.svg` (browser icon)
   - Keeps PNG icons with `/selah/` prefix for PWA
5. **`dist/manifest.json`** (MODIFIED)
   - Synced favicon path fix

### Synced Files
6. **`manifest.json`** (root - synced from dist)
7. **`assets/manifest.json`** (synced from dist)
8. **`assets/*`** (synced from dist/assets)

## Tier Entitlements

### free_trial (3-day trial)
- 100 credits
- 10 scripture verses max
- 50 credits per request max
- Basic check-ins
- Streak tracking
- No deep AI context
- No export
- No priority support

### free (after trial expires)
- Same as free_trial

### starter ($9/mo)
- 1,000 credits per month
- 999 scripture verses (essentially unlimited)
- 100 credits per request max
- Basic check-ins
- Streak tracking
- No deep AI context
- No export
- No priority support

### pro ($19/mo)
- 3,500 credits per month
- 999 scripture verses
- 200 credits per request max
- Deep AI context
- Export enabled
- Priority support
- Full streak tracking

### lifetime ($99 once)
- 1,500 credits per month (recurring monthly credit allowance)
- 999 scripture verses
- 200 credits per request max
- Deep AI context
- Export enabled
- Priority support
- Full streak tracking

## API Endpoint Changes

### `/api/ai`
**New 403 responses:**
- Trial expired: "Your 3-day free trial has ended. Upgrade to continue using AI features."
- Feature locked: "This feature requires a higher subscription tier. Current tier: X"
- Request limit exceeded: "Your current tier allows max X credits per request"

**Request body now accepts:**
- `feature` parameter to specify feature type (default: 'standard')

### `/api/billing/checkout`
**Returns:**
- `checkout_url`: IntaSend checkout URL with metadata
- `credits`: Credit amount for the pack
- `pack`: Pack name (starter/pro/lifetime)

**Credit amounts:**
- starter: 1,000 credits
- pro: 3,500 credits
- lifetime: 1,500 credits (monthly allowance)

### `/api/webhooks/intasend`
**On payment success:**
- Calls `upgrade_subscription` RPC to upgrade user's tier
- Adds credits based on pack purchased
- Returns new tier and credit amount

## Required Actions

### 1. Update Supabase Database
Run the updated `supabase/schema.sql` in your Supabase SQL Editor to:
- Add the new `free_trial` tier enum
- Add `trial_ends_at` column
- Create `tier_features` table with entitlements
- Insert tier feature configurations
- Update the trigger for 3-day trial signup
- Add the new RPC functions

**Note:** If you already ran the original schema, you may need to:
```sql
-- Drop and recreate enum (PostgreSQL limitation)
DROP TYPE subscription_tier CASCADE;
-- Then re-run the entire schema
```

### 2. Update Cloudflare Worker Secrets
Set/update the following secrets via `wrangler secret put <NAME>`:
- `SUPABASE_URL` (existing)
- `SUPABASE_ANON_KEY` (existing)
- `SUPABASE_SERVICE_ROLE_KEY` (existing)
- `SUPABASE_JWT_SECRET` (existing)
- `GROQ_API_KEY` (existing)
- `INTASEND_WEBHOOK_SECRET` (new, replace LEMON_SQUEEZY_WEBHOOK_SECRET if exists)

### 3. Deploy Cloudflare Worker
```bash
cd cloudflare-worker
wrangler deploy
```

### 4. Test Endpoints
Test the tier gating by:
1. Creating a new account (should get 3-day trial)
2. Calling `/api/ai` with valid JWT (should work during trial)
3. Wait 3 days or manually expire trial to test 403 response
4. Test `/api/billing/checkout` returns correct credit amounts
5. Test webhook handling (simulated IntaSend payment)

## Exact Files to Upload to GitHub

1. `supabase/schema.sql`
2. `cloudflare-worker/src/index.js`
3. `cloudflare-worker/wrangler.toml`
4. `public/manifest.json`
5. `dist/manifest.json`
6. `manifest.json` (root)
7. `assets/manifest.json`
8. `assets/*` (all synced assets)

## Next Steps (Option B)

Once Phase 2C is deployed and tested:
- **Landing page redesign** with sticky header, hero, features, how it works, pricing table, FAQ, footer
- **Auth modal** extracted from main page
- **AppContext tier gating** with upgrade prompts for locked features
- **Frontend entitlement enforcement** (scripture verse limits, export flags, etc.)
