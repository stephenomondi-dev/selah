-- Migration: Add free_trial tier and trial_ends_at column
-- Run this after the original schema.sql has been executed

-- Step 1: Add the new enum value to subscription_tier
-- PostgreSQL doesn't support ALTER TYPE ADD VALUE directly with IF NOT EXISTS
-- We need to add it manually if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'free_trial' AND enumtypid = 'subscription_tier'::regtype) THEN
        ALTER TYPE subscription_tier ADD VALUE 'free_trial' BEFORE 'free';
    END IF;
END $$;

-- Step 2: Add trial_ends_at column to subscriptions table
ALTER TABLE public.subscriptions 
ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMP WITH TIME ZONE;

-- Step 3: Update constraint to include 'trial_expired'
ALTER TABLE public.subscriptions 
DROP CONSTRAINT IF EXISTS valid_status;

ALTER TABLE public.subscriptions 
ADD CONSTRAINT valid_status 
CHECK (status IN ('active', 'cancelled', 'past_due', 'trial_expired'));

-- Step 4: Create tier_features table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.tier_features (
  tier subscription_tier PRIMARY KEY,
  max_scripture_verses INTEGER NOT NULL DEFAULT 10,
  max_credits_per_month INTEGER NOT NULL DEFAULT 100,
  max_credits_per_request INTEGER NOT NULL DEFAULT 50,
  deep_ai_context BOOLEAN NOT NULL DEFAULT false,
  export_enabled BOOLEAN NOT NULL DEFAULT false,
  priority_support BOOLEAN NOT NULL DEFAULT false,
  streak_tracking BOOLEAN NOT NULL DEFAULT true
);

-- Step 5: Insert tier features (upsert)
INSERT INTO public.tier_features (tier, max_scripture_verses, max_credits_per_month, max_credits_per_request, deep_ai_context, export_enabled, priority_support, streak_tracking) VALUES
  ('free_trial', 10, 100, 50, false, false, false, true),
  ('free', 10, 100, 50, false, false, false, true),
  ('starter', 999, 1000, 100, false, false, false, true),
  ('pro', 999, 3500, 200, true, true, true, true),
  ('lifetime', 999, 1500, 200, true, true, true, true)
ON CONFLICT (tier) DO UPDATE SET
  max_scripture_verses = EXCLUDED.max_scripture_verses,
  max_credits_per_month = EXCLUDED.max_credits_per_month,
  max_credits_per_request = EXCLUDED.max_credits_per_request,
  deep_ai_context = EXCLUDED.deep_ai_context,
  export_enabled = EXCLUDED.export_enabled,
  priority_support = EXCLUDED.priority_support,
  streak_tracking = EXCLUDED.streak_tracking;

-- Step 6: Update handle_new_user trigger to create 3-day trial
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  );
  
  -- Initialize credit balance with free trial credits
  INSERT INTO public.credit_balances (user_id, balance)
  VALUES (NEW.id, 100);
  
  -- Initialize free trial subscription (3 days)
  INSERT INTO public.subscriptions (user_id, tier, status, trial_ends_at)
  VALUES (NEW.id, 'free_trial', 'active', NOW() + INTERVAL '3 days');
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 7: Update get_user_status to include trial status
CREATE OR REPLACE FUNCTION public.get_user_status(p_user_id UUID)
RETURNS JSON AS $$
DECLARE
  sub subscription_tier;
  sub_status TEXT;
  trial_ends_at TIMESTAMP WITH TIME ZONE;
  credit_balance INTEGER;
  is_trial_expired BOOLEAN;
BEGIN
  SELECT tier, status, trial_ends_at INTO sub, sub_status, trial_ends_at
  FROM public.subscriptions
  WHERE user_id = p_user_id AND status = 'active'
  ORDER BY created_at DESC
  LIMIT 1;
  
  SELECT balance INTO credit_balance
  FROM public.credit_balances
  WHERE user_id = p_user_id;
  
  -- Check if trial is expired
  is_trial_expired := (sub = 'free_trial'::subscription_tier AND trial_ends_at < NOW());
  
  -- If trial expired, return as free tier
  IF is_trial_expired THEN
    sub := 'free'::subscription_tier;
    sub_status := 'trial_expired';
  END IF;
  
  RETURN json_build_object(
    'subscription', COALESCE(sub, 'free'::subscription_tier),
    'subscription_status', COALESCE(sub_status, 'active'),
    'trial_ends_at', trial_ends_at,
    'credit_balance', COALESCE(credit_balance, 0)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 8: Add upgrade_subscription function
CREATE OR REPLACE FUNCTION public.upgrade_subscription(
  p_user_id UUID,
  p_new_tier subscription_tier
)
RETURNS BOOLEAN AS $$
BEGIN
  -- Cancel existing active subscription
  UPDATE public.subscriptions
  SET status = 'cancelled',
      cancelled_at = NOW()
  WHERE user_id = p_user_id AND status = 'active';
  
  -- Create new subscription
  INSERT INTO public.subscriptions (user_id, tier, status)
  VALUES (p_user_id, p_new_tier, 'active');
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 9: Add RLS for tier_features
ALTER TABLE public.tier_features ENABLE ROW LEVEL SECURITY;

-- Drop policy if exists, then create it
DROP POLICY IF EXISTS "Authenticated users can view tier features" ON public.tier_features;
CREATE POLICY "Authenticated users can view tier features"
  ON public.tier_features FOR SELECT
  USING (auth.role() = 'authenticated');

-- Step 10: Grant execute permission for upgrade_subscription
GRANT EXECUTE ON FUNCTION public.upgrade_subscription(UUID, subscription_tier) TO authenticated;

-- Step 11: Update existing free subscriptions to free_trial if they were created recently (optional)
-- This gives existing users a trial if they signed up recently
UPDATE public.subscriptions
SET tier = 'free_trial',
    trial_ends_at = created_at + INTERVAL '3 days'
WHERE tier = 'free' 
  AND created_at > NOW() - INTERVAL '3 days'
  AND status = 'active';
