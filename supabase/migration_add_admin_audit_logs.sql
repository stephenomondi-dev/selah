-- Create admin_audit_logs table
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_user_id UUID NOT NULL,
  target_user_email TEXT NOT NULL,
  reason TEXT,
  metadata JSONB,
  email_sent BOOLEAN DEFAULT false,
  email_message_id TEXT,
  email_error TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_admin_email ON public.admin_audit_logs(admin_email);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_target_user_id ON public.admin_audit_logs(target_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON public.admin_audit_logs(created_at DESC);

-- Enable RLS
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Service role can insert audit logs" ON public.admin_audit_logs;
DROP POLICY IF EXISTS "Service role can read audit logs" ON public.admin_audit_logs;

-- Allow service role to insert
CREATE POLICY "Service role can insert audit logs" ON public.admin_audit_logs
  FOR INSERT WITH CHECK (true);

-- Allow service role to select
CREATE POLICY "Service role can read audit logs" ON public.admin_audit_logs
  FOR SELECT USING (true);
