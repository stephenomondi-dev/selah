# Supabase Setup Guide for Selah

This guide walks through setting up Supabase for the Selah app's authentication, subscription, and credit system.

## Prerequisites

- A Supabase account (free tier is sufficient for development)
- Cloudflare account (for Workers deployment)

## Step 1: Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and sign in or create an account
2. Click "New Project"
3. Fill in project details:
   - **Name**: `selah-app` (or your preferred name)
   - **Database Password**: Generate a strong password and save it securely
   - **Region**: Choose a region close to your users
4. Click "Create new project"
5. Wait for the project to be provisioned (2-3 minutes)

## Step 2: Configure Authentication

1. Go to **Authentication** → **Providers**
2. Enable **Email** provider (enabled by default)
3. Go to **Authentication** → **URL Configuration**
4. Set **Site URL** to your Cloudflare Pages domain:
   - Development: `http://localhost:5173`
   - Production: `https://your-domain.pages.dev`
5. Set **Redirect URLs** to include:
   - `http://localhost:5173/**`
   - `https://your-domain.pages.dev/**`

## Step 3: Run the SQL Schema

1. Go to **SQL Editor** in the left sidebar
2. Click "New Query"
3. Copy the contents of `supabase/schema.sql`
4. Paste into the SQL Editor
5. Click "Run" to execute the schema
6. Verify all tables and functions were created successfully

## Step 4: Get Supabase Credentials

1. Go to **Project Settings** → **API**
2. Copy the following values (you'll need these for Cloudflare Workers):

### Required Environment Variables:
- `SUPABASE_URL`: Project URL (e.g., `https://xyz.supabase.co`)
- `SUPABASE_ANON_KEY`: anon/public key
- `SUPABASE_SERVICE_ROLE_KEY`: service_role key (for server-side operations)
- `SUPABASE_JWT_SECRET`: JWT secret (under "JWT Secret" section)

**⚠️ IMPORTANT**: Never expose `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_JWT_SECRET` in client-side code. These are for backend use only.

## Step 5: Configure Row Level Security (RLS)

The schema includes RLS policies, but verify they're active:

1. Go to **Database** → **Tables**
2. For each table (`profiles`, `subscriptions`, `credit_balances`, `usage_logs`, `credit_transactions`):
   - Click the table name
   - Verify "Enable RLS" is toggled ON
   - Check that policies are listed under "Policies"

## Step 6: Test User Signup

1. Go to **Authentication** → **Users**
2. Click "Add User" → "Create New User"
3. Enter an email and password
4. Check that the user appears in the list
5. Verify that a corresponding row was created in:
   - `public.profiles`
   - `public.credit_balances` (with 100 initial credits)
   - `public.subscriptions` (with 'free' tier)

## Step 7: Verify RPC Functions

Test the RPC functions in the SQL Editor:

```sql
-- Test get_user_status (replace UUID with an actual user ID)
SELECT public.get_user_status('YOUR_USER_UUID'::uuid);

-- Expected output:
-- {"subscription": "free", "subscription_status": "active", "credit_balance": 100}
```

## Step 8: Prepare for Cloudflare Workers

You now have all the Supabase credentials needed for the Cloudflare Worker configuration.

**Secrets needed for Cloudflare Workers:**
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_JWT_SECRET`
- `GROQ_API_KEY` (from Groq console)
- `LEMON_SQUEEZY_WEBHOOK_SECRET` (for billing webhooks, optional for Phase 1)

## Step 9: (Optional) Enable Database Webhooks

For future integration with Lemon Squeezy webhooks:

1. Go to **Database** → **Webhooks**
2. Click "Add Webhook"
3. Enter your Cloudflare Worker webhook URL:
   - `https://your-worker.workers.dev/api/billing/webhook`
4. Select tables to listen to (e.g., `subscriptions`, `credit_transactions`)
5. Save the webhook URL for later configuration

## Troubleshooting

### User signup not creating profile
- Check that the `on_auth_user_created` trigger exists:
  ```sql
  SELECT * FROM pg_trigger WHERE tgname = 'on_auth_user_created';
  ```
- Verify the trigger function exists:
  ```sql
  SELECT * FROM pg_proc WHERE proname = 'handle_new_user';
  ```

### RPC function permission denied
- Ensure RLS is enabled and policies are correct
- Check that the user is authenticated when calling RPC functions
- Verify execute permissions are granted:
  ```sql
  SELECT * FROM pg_proc WHERE proname = 'deduct_credits';
  ```

### Credit balance not updating
- Check the `credit_balances` table for the user ID
- Verify the `deduct_credits` function is being called with correct parameters
- Ensure the user has sufficient credits before deduction

## Next Steps

After completing Supabase setup:

1. Deploy the Cloudflare Worker (see `cloudflare-worker/index.js`)
2. Configure the Worker environment variables with your Supabase credentials
3. Test the `/api/ai` endpoint with a valid Supabase JWT
4. Proceed to Phase 2: Frontend refactor
