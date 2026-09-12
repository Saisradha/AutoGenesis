-- ==============================================================================
-- AutoGenesis: Supabase Auth Duplicate Accounts Inspection & Resolution Script
-- ==============================================================================
-- Purpose:
-- Fixes the error:
--   "Multiple accounts with the same email address in the same linking domain detected"
-- which occurs when Supabase has multiple user accounts or identities in auth.users
-- and auth.identities sharing the same email address.
--
-- Instructions:
-- 1. Open your Supabase Dashboard: https://supabase.com/dashboard
-- 2. Select your project -> SQL Editor -> New Query.
-- 3. Run STEP 1 to inspect the duplicate accounts for your email.
-- 4. Run STEP 2 (Option A, B, or C) to resolve/clean up the duplicate account.
--
-- Note on Cascade Safety:
-- Foreign keys referencing auth.users(id) in public.profiles and public.projects
-- are configured with ON DELETE CASCADE, meaning related rows will be cleaned safely.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- STEP 1: Inspect duplicate users and identities for your email
-- Replace 'saisradha888@gmail.com' with your target email if different.
-- ------------------------------------------------------------------------------
SELECT
  id AS user_id,
  email,
  created_at,
  last_sign_in_at,
  confirmed_at,
  is_sso_user,
  raw_app_meta_data->>'provider' as primary_provider,
  raw_user_meta_data->>'full_name' as display_name
FROM auth.users
WHERE lower(email) = lower('saisradha888@gmail.com')
ORDER BY created_at ASC;

-- Inspect all identities matching this email across providers
SELECT
  i.id AS identity_id,
  i.user_id,
  i.provider,
  i.identity_data->>'email' AS identity_email,
  i.created_at,
  i.last_sign_in_at
FROM auth.identities i
WHERE lower(i.identity_data->>'email') = lower('saisradha888@gmail.com')
   OR i.user_id IN (
     SELECT u.id FROM auth.users u WHERE lower(u.email) = lower('saisradha888@gmail.com')
   )
ORDER BY i.created_at ASC;

-- ------------------------------------------------------------------------------
-- STEP 2: Safe Resolution Options
-- ------------------------------------------------------------------------------

-- ------------------------------------------------------------------------------
-- Option A: Complete Fresh Reset for this email (Recommended)
-- Best when you want to fresh log in with GitHub or Google without any legacy conflict.
-- ------------------------------------------------------------------------------
/*
BEGIN;

DELETE FROM auth.users
WHERE lower(email) = lower('saisradha888@gmail.com');

COMMIT;
*/

-- ------------------------------------------------------------------------------
-- Option B: Keep the Most Recently Active User and Clean Duplicates
-- Retains the most recently signed-in account while purging orphaned duplicates.
-- ------------------------------------------------------------------------------
/*
BEGIN;

WITH ranked_users AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY lower(email)
      ORDER BY last_sign_in_at DESC NULLS LAST, created_at DESC
    ) AS rank
  FROM auth.users
  WHERE lower(email) = lower('saisradha888@gmail.com')
)
DELETE FROM auth.users
WHERE id IN (
  SELECT id FROM ranked_users WHERE rank > 1
);

COMMIT;
*/

-- ------------------------------------------------------------------------------
-- Option C: Delete Only Duplicate Orphaned Identities
-- If user account exists but duplicate identity rows are bound to an invalid provider.
-- ------------------------------------------------------------------------------
/*
BEGIN;

DELETE FROM auth.identities
WHERE lower(identity_data->>'email') = lower('saisradha888@gmail.com')
  AND provider = 'email'; -- or specify provider to purge: 'google', 'github'

COMMIT;
*/
