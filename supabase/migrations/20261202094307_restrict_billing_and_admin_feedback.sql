BEGIN;

-- Only the payment processor writes balances and invoices.
REVOKE ALL PRIVILEGES ON public.user_credits, public.usage_invoices FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_credits, public.usage_invoices TO authenticated;
DROP POLICY IF EXISTS "Users can manage own credits" ON public.user_credits;
DROP POLICY IF EXISTS "Users can insert own invoices" ON public.usage_invoices;

-- Supabase Auth maintains app_metadata. Clients may edit their user_metadata.
DROP POLICY IF EXISTS "Administrators can read feedback" ON public.beta_feedback;
CREATE POLICY "Administrators can read feedback" ON public.beta_feedback
  FOR SELECT TO authenticated
  USING ((SELECT auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

COMMIT;
