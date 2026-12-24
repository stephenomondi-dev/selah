# Cloudflare Worker Setup for Selah API

This directory contains the Cloudflare Worker that handles AI requests with Supabase authentication and credit management.

## Prerequisites

- Node.js 18+ installed
- Wrangler CLI installed: `npm install -g wrangler`
- Cloudflare account
- Supabase project set up (see `../supabase/SETUP.md`)
- Groq API key

## Step 1: Install Dependencies

This project uses no external dependencies for the Worker itself, but you need Wrangler:

```bash
npm install -g wrangler
```

## Step 2: Authenticate with Cloudflare

```bash
wrangler login
```

This will open a browser window to authenticate with your Cloudflare account.

## Step 3: Configure wrangler.toml

Edit `wrangler.toml` to update:

1. **Worker name**: Change `name = "selah-api"` if desired
2. **Routes**: Update the `pattern` and `zone_name` to match your Cloudflare Pages domain:
   ```toml
   [[routes]]
   pattern = "https://your-domain.pages.dev/api/*"
   zone_name = "your-domain.pages.dev"
   ```

## Step 4: Set Environment Secrets

Set the required secrets for your Worker:

```bash
# Supabase credentials (from Supabase Project Settings → API)
wrangler secret put SUPABASE_URL
wrangler secret put SUPABASE_ANON_KEY
wrangler secret put SUPABASE_SERVICE_ROLE_KEY
wrangler secret put SUPABASE_JWT_SECRET

# Groq API key (from console.groq.com)
wrangler secret put GROQ_API_KEY

# Lemon Squeezy webhook secret (optional for Phase 1)
wrangler secret put LEMON_SQUEEZY_WEBHOOK_SECRET
```

When prompted, paste each secret value. These are encrypted and stored securely in Cloudflare.

**Secret values needed:**
- `SUPABASE_URL`: Your Supabase project URL (e.g., `https://xyz.supabase.co`)
- `SUPABASE_ANON_KEY`: The anon/public key from Supabase
- `SUPABASE_SERVICE_ROLE_KEY`: The service_role key from Supabase (backend-only)
- `SUPABASE_JWT_SECRET`: The JWT secret from Supabase (backend-only)
- `GROQ_API_KEY`: Your Groq API key from [console.groq.com](https://console.groq.com)
- `LEMON_SQUEEZY_WEBHOOK_SECRET`: Your Lemon Squeezy webhook signing secret (optional for Phase 1)

## Step 5: Deploy the Worker

```bash
# Deploy to Cloudflare
wrangler deploy
```

This will build and deploy your Worker to Cloudflare's edge network.

The output will show your Worker URL, typically:
```
Published selah-api (X.X sec)
  https://selah-api.YOUR-ACCOUNT.workers.dev
```

## Step 6: Test the Worker

### Test AI endpoint (requires Supabase JWT)

1. First, get a Supabase JWT by signing in via the Supabase client or API
2. Test the endpoint:

```bash
curl -X POST https://selah-api.YOUR-ACCOUNT.workers.dev/api/ai \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_SUPABASE_JWT" \
  -d '{
    "messages": [
      {"role": "user", "content": "Hello, Selah!"}
    ],
    "model": "llama-3.3-70b-versatile",
    "max_tokens": 100
  }'
```

Expected response:
```json
{
  "id": "chat-xxx",
  "choices": [...],
  "usage": {
    "prompt_tokens": 10,
    "completion_tokens": 50,
    "total_tokens": 60,
    "credits_used": 1,
    "remaining_credits": 99
  }
}
```

### Test billing webhook endpoint

```bash
curl -X POST https://selah-api.YOUR-ACCOUNT.workers.dev/api/billing/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "meta": {
      "event_name": "subscription_created"
    }
  }'
```

Expected response (Phase 1 placeholder):
```json
{
  "message": "Webhook endpoint ready for Lemon Squeezy integration",
  "received_at": "2024-01-01T00:00:00.000Z",
  "event_type": "subscription_created"
}
```

## Step 7: Configure Routes for Cloudflare Pages

If you're using Cloudflare Pages for the frontend, you need to configure routes so that `/api/*` requests go to the Worker:

1. Go to Cloudflare Dashboard → Pages → Your project
2. Click **Settings** → **Functions**
3. Add a route mapping:
   - **Pattern**: `/api/*`
   - **Worker**: `selah-api`

Alternatively, you can use the `[[routes]]` section in `wrangler.toml` (already configured).

## Step 8: Monitor Logs

View Worker logs in real-time:

```bash
wrangler tail
```

This will show request logs, errors, and console output from your Worker.

## Local Development

To test the Worker locally:

```bash
wrangler dev
```

This starts a local development server at `http://localhost:8787`.

You'll need to set local secrets:

```bash
wrangler secret put SUPABASE_URL --local
wrangler secret put SUPABASE_ANON_KEY --local
# ... repeat for all secrets
```

## Troubleshooting

### "Invalid token" error
- Verify the Supabase JWT is valid and not expired
- Check that `SUPABASE_JWT_SECRET` is set correctly in Worker secrets
- Ensure the token is sent in the `Authorization: Bearer <token>` header

### "Insufficient credits" error
- Check the user's credit balance in Supabase:
  ```sql
  SELECT * FROM public.credit_balances WHERE user_id = 'YOUR_USER_UUID';
  ```
- Verify the user was created during signup with initial credits

### "Groq API error"
- Verify `GROQ_API_KEY` is set correctly
- Check your Groq API quota at [console.groq.com](https://console.groq.com)
- Ensure the model name is valid (e.g., `llama-3.3-70b-versatile`)

### Worker deployment fails
- Ensure you're authenticated: `wrangler login`
- Check that `wrangler.toml` has valid syntax
- Verify your Cloudflare account has Workers enabled

### CORS errors
- The Worker includes CORS headers for all responses
- If you still see CORS errors, check your browser console for specific error details
- Ensure the request includes the `Authorization` header

## Architecture Overview

```
Frontend (React) → Cloudflare Worker → Groq API
                    ↓
              Supabase (auth, credits, usage logs)
```

1. Frontend sends request to Worker with Supabase JWT
2. Worker verifies JWT and checks user's credit balance
3. Worker calls Groq API with server-side API key
4. Worker deducts credits atomically via Supabase RPC
5. Worker logs usage to Supabase
6. Worker returns Groq response with credit usage info

## Security Notes

- **Never expose** `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, or `GROQ_API_KEY` in client-side code
- All sensitive data is stored as Cloudflare secrets
- The Worker verifies Supabase JWTs before processing requests
- Credit deduction is atomic via PostgreSQL transaction
- Usage is logged for audit purposes

## Next Steps

After deploying the Worker:

1. Test the endpoints with a real Supabase user
2. Verify credit deduction works correctly
3. Proceed to Phase 2: Frontend refactor to use the Worker instead of direct Groq calls
4. Implement Lemon Squeezy webhook handling in Phase 2
