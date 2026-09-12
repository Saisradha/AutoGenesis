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
-- 4. Run STEP 2 to resolve/clean up the duplicate account.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- STEP 1: Inspect duplicate users and identities for your email
-- Replace 'saisradha888@gmail.com' with your target email if different.
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  RAISE NOTICE 'Inspecting duplicate users in auth.users...';
END $$;

SELECT
  id,
  email,
  created_at,
  last_sign_in_at,
  confirmed_at,
  raw_app_meta_data->>'provider' as provider,
  raw_user_meta_data->>'full_name' as name
FROM auth.users
WHERE lower(email) = lower('saisradha888@gmail.com')
ORDER BY created_at ASC;

-- Inspect all identities for the email
SELECT
  id,
  user_id,
  provider,
  identity_data->>'email' as identity_email,
  created_at,
  last_sign_in_at
FROM auth.identities
WHERE lower(identity_data->>'email') = lower('saisradha888@gmail.com')
   OR user_id IN (
     SELECT id FROM auth.users WHERE lower(email) = lower('saisradha888@gmail.com')
   );

-- ------------------------------------------------------------------------------
-- STEP 2: Safe Resolution
-- If you have duplicate user rows:
-- You can either delete all user rows for this email so you can sign in fresh:
-- ------------------------------------------------------------------------------

-- Option A: Complete Fresh Reset for this email (Recommended if you want to fresh login via GitHub/Google)
-- Uncomment the block below to run:
/*
DELETE FROM auth.users
WHERE lower(email) = lower('saisradha888@gmail.com');
*/

-- Option B: Keep the newest/confirmed user row and delete older duplicates
-- Uncomment the block below to run:
/*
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
*/
