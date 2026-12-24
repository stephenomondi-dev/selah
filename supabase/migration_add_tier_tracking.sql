-- Migration: Add enhanced tier tracking to profiles table
-- Run this in your Supabase SQL Editor

-- Add new columns to profiles table
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS selected_tier subscription_tier DEFAULT 'free_trial',
  ADD COLUMN IF NOT EXISTS active_tier subscription_tier DEFAULT 'free_trial',
  ADD COLUMN IF NOT EXISTS tier_status TEXT DEFAULT 'trialing' CHECK (tier_status IN ('trialing', 'active', 'pending_payment', 'expired')),
  ADD COLUMN IF NOT EXISTS credits_monthly_allowance INTEGER DEFAULT 100,
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT false;

-- Update the status constraint to include new statuses
ALTER TABLE public.subscriptions
  DROP CONSTRAINT IF EXISTS valid_status;

ALTER TABLE public.subscriptions
  ADD CONSTRAINT valid_status CHECK (status IN ('active', 'cancelled', 'past_due', 'trial_expired', 'pending_payment'));

-- Update tier_features to match the new tier config
DELETE FROM public.tier_features;

INSERT INTO public.tier_features (tier, max_scripture_verses, max_credits_per_month, max_credits_per_request, deep_ai_context, export_enabled, priority_support, streak_tracking) VALUES
  ('free_trial', 10, 100, 50, false, false, false, true),
  ('free', 10, 100, 50, false, false, false, true),
  ('starter', 999, 1000, 100, false, false, false, true),
  ('pro', 999, 3500, 200, true, true, true, true),
  ('lifetime', 999, 1500, 200, true, true, true, true);

-- Update handle_new_user trigger to set email_verified from auth.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, selected_tier, active_tier, tier_status, credits_monthly_allowance, email_verified)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    'free_trial',
    'free_trial',
    'trialing',
    100,
    COALESCE(NEW.email_confirmed_at IS NOT NULL, false)
  );

  -- Create subscription record
  INSERT INTO public.subscriptions (user_id, tier, status, trial_ends_at)
  VALUES (
    NEW.id,
    'free_trial',
    'active',
    NOW() + INTERVAL '3 days'
  );

  -- Create initial credit balance
  INSERT INTO public.credit_balances (user_id, balance)
  VALUES (NEW.id, 100);

  -- Log initial credit transaction
  INSERT INTO public.credit_transactions (user_id, amount, type, description)
  VALUES (NEW.id, 100, 'bonus', 'Free trial signup bonus');

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to update email_verified when email is confirmed
CREATE OR REPLACE FUNCTION public.handle_email_confirmation()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.profiles
  SET email_verified = true,
      updated_at = NOW()
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for email confirmation
DROP TRIGGER IF EXISTS on_auth_user_email_confirmed ON auth.users;

CREATE TRIGGER on_auth_user_email_confirmed
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.handle_email_confirmation();

-- Update get_user_status to include new fields
CREATE OR REPLACE FUNCTION public.get_user_status(p_user_id UUID)
RETURNS JSON AS $$
DECLARE
  v_subscriptions RECORD;
  v_credit_balance INTEGER;
  v_profile RECORD;
  v_result JSON;
BEGIN
  -- Get profile
  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = p_user_id;

  -- Get subscription
  SELECT * INTO v_subscriptions
  FROM public.subscriptions
  WHERE user_id = p_user_id
  ORDER BY created_at DESC
  LIMIT 1;

  -- Get credit balance
  SELECT COALESCE(balance, 0) INTO v_credit_balance
  FROM public.credit_balances
  WHERE user_id = p_user_id;

  -- Check if trial is expired
  IF v_subscriptions.tier = 'free_trial' AND v_subscriptions.trial_ends_at < NOW() THEN
    UPDATE public.subscriptions
    SET status = 'trial_expired',
        updated_at = NOW()
    WHERE id = v_subscriptions.id;
    v_subscriptions.status := 'trial_expired';
  END IF;

  -- Build result
  v_result := json_build_object(
    'subscription', v_subscriptions.tier,
    'subscription_status', v_subscriptions.status,
    'selected_tier', COALESCE(v_profile.selected_tier, 'free_trial'),
    'active_tier', COALESCE(v_profile.active_tier, 'free_trial'),
    'tier_status', COALESCE(v_profile.tier_status, 'trialing'),
    'trial_ends_at', v_subscriptions.trial_ends_at,
    'credit_balance', v_credit_balance,
    'credits_monthly_allowance', COALESCE(v_profile.credits_monthly_allowance, 100),
    'email_verified', COALESCE(v_profile.email_verified, false)
  );

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to update selected_tier during signup
CREATE OR REPLACE FUNCTION public.set_selected_tier(p_user_id UUID, p_tier subscription_tier)
RETURNS VOID AS $$
BEGIN
  UPDATE public.profiles
  SET selected_tier = p_tier,
      updated_at = NOW()
  WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.set_selected_tier TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_status TO authenticated;
