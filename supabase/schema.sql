-- Selah: Before the Throne - Supabase Schema
-- Run this in your Supabase SQL Editor

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table (extends auth.users with additional fields)
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Subscription tiers enum
CREATE TYPE subscription_tier AS ENUM ('free_trial', 'free', 'starter', 'pro', 'lifetime');

-- Subscriptions table
CREATE TABLE public.subscriptions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  tier subscription_tier NOT NULL DEFAULT 'free_trial',
  status TEXT NOT NULL DEFAULT 'active', -- active, cancelled, past_due, trial_expired
  trial_ends_at TIMESTAMP WITH TIME ZONE,
  lemon_squeezy_subscription_id TEXT UNIQUE,
  lemon_squeezy_variant_id TEXT,
  renews_at TIMESTAMP WITH TIME ZONE,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT valid_status CHECK (status IN ('active', 'cancelled', 'past_due', 'trial_expired'))
);

-- Credit balances table
CREATE TABLE public.credit_balances (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
  balance INTEGER NOT NULL DEFAULT 0, -- credit units
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Usage logs table
CREATE TABLE public.usage_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  model TEXT NOT NULL, -- e.g., 'llama-3.3-70b-versatile'
  prompt_tokens INTEGER NOT NULL,
  completion_tokens INTEGER NOT NULL,
  total_tokens INTEGER NOT NULL,
  credits_used INTEGER NOT NULL, -- credits deducted
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Credit transactions table (for purchases, refunds, adjustments)
CREATE TABLE public.credit_transactions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL, -- positive for additions, negative for deductions
  type TEXT NOT NULL, -- 'purchase', 'usage', 'refund', 'bonus', 'adjustment'
  description TEXT,
  reference_id TEXT, -- webhook ID, usage log ID, etc.
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tier feature entitlements
CREATE TABLE public.tier_features (
  tier subscription_tier PRIMARY KEY,
  max_scripture_verses INTEGER NOT NULL DEFAULT 10,
  max_credits_per_month INTEGER NOT NULL DEFAULT 100,
  max_credits_per_request INTEGER NOT NULL DEFAULT 50,
  deep_ai_context BOOLEAN NOT NULL DEFAULT false,
  export_enabled BOOLEAN NOT NULL DEFAULT false,
  priority_support BOOLEAN NOT NULL DEFAULT false,
  streak_tracking BOOLEAN NOT NULL DEFAULT true
);

-- Insert tier entitlements
INSERT INTO public.tier_features (tier, max_scripture_verses, max_credits_per_month, max_credits_per_request, deep_ai_context, export_enabled, priority_support, streak_tracking) VALUES
  ('free_trial', 10, 100, 50, false, false, false, true),
  ('free', 10, 100, 50, false, false, false, true),
  ('starter', 999, 1000, 100, false, false, false, true),
  ('pro', 999, 3500, 200, true, true, true, true),
  ('lifetime', 999, 1500, 200, true, true, true, true);

-- Indexes for performance
CREATE INDEX idx_subscriptions_user_id ON public.subscriptions(user_id);
CREATE INDEX idx_subscriptions_status ON public.subscriptions(status);
CREATE INDEX idx_credit_balances_user_id ON public.credit_balances(user_id);
CREATE INDEX idx_usage_logs_user_id ON public.usage_logs(user_id);
CREATE INDEX idx_usage_logs_timestamp ON public.usage_logs(timestamp DESC);
CREATE INDEX idx_credit_transactions_user_id ON public.credit_transactions(user_id);

-- Function to create profile on user signup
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
  VALUES (NEW.id, 100); -- 100 free credits for new users
  
  -- Initialize free trial subscription (3 days)
  INSERT INTO public.subscriptions (user_id, tier, status, trial_ends_at)
  VALUES (NEW.id, 'free_trial', 'active', NOW() + INTERVAL '3 days');
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to call handle_new_user on signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Atomic RPC to deduct credits
CREATE OR REPLACE FUNCTION public.deduct_credits(
  p_user_id UUID,
  p_credits_to_deduct INTEGER
)
RETURNS BOOLEAN AS $$
DECLARE
  current_balance INTEGER;
BEGIN
  -- Lock the row for this user
  SELECT balance INTO current_balance
  FROM public.credit_balances
  WHERE user_id = p_user_id
  FOR UPDATE;
  
  -- Check if user has enough credits
  IF current_balance IS NULL OR current_balance < p_credits_to_deduct THEN
    RETURN FALSE;
  END IF;
  
  -- Deduct credits atomically
  UPDATE public.credit_balances
  SET balance = balance - p_credits_to_deduct,
      updated_at = NOW()
  WHERE user_id = p_user_id;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC to add credits (for purchases, bonuses)
CREATE OR REPLACE FUNCTION public.add_credits(
  p_user_id UUID,
  p_amount INTEGER,
  p_type TEXT,
  p_description TEXT DEFAULT NULL,
  p_reference_id TEXT DEFAULT NULL
)
RETURNS INTEGER AS $$
DECLARE
  new_balance INTEGER;
BEGIN
  -- Insert credit transaction
  INSERT INTO public.credit_transactions (user_id, amount, type, description, reference_id)
  VALUES (p_user_id, p_amount, p_type, p_description, p_reference_id);
  
  -- Update balance (create if doesn't exist)
  INSERT INTO public.credit_balances (user_id, balance)
  VALUES (p_user_id, p_amount)
  ON CONFLICT (user_id) DO UPDATE
  SET balance = credit_balances.balance + p_amount,
      updated_at = NOW();
  
  -- Return new balance
  SELECT balance INTO new_balance
  FROM public.credit_balances
  WHERE user_id = p_user_id;
  
  RETURN new_balance;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC to get user's subscription and credit info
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

-- RPC to upgrade subscription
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

-- Row Level Security (RLS) policies

-- Profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Subscriptions
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own subscriptions"
  ON public.subscriptions FOR SELECT
  USING (auth.uid() = user_id);

-- Credit balances
ALTER TABLE public.credit_balances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own credit balance"
  ON public.credit_balances FOR SELECT
  USING (auth.uid() = user_id);

-- Usage logs
ALTER TABLE public.usage_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own usage logs"
  ON public.usage_logs FOR SELECT
  USING (auth.uid() = user_id);

-- Credit transactions
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own credit transactions"
  ON public.credit_transactions FOR SELECT
  USING (auth.uid() = user_id);

-- Tier features (public config, readable by all authenticated users)
ALTER TABLE public.tier_features ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can view tier features"
  ON public.tier_features FOR SELECT
  USING (auth.role() = 'authenticated');

-- Grant execute permissions on RPC functions to authenticated users
GRANT EXECUTE ON FUNCTION public.deduct_credits(UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_credits(UUID, INTEGER, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_status(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upgrade_subscription(UUID, subscription_tier) TO authenticated;
