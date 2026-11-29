-- Optional READ-ONLY checks for Supabase SQL Editor. No changes are executed.
-- 1. Inspect the existing trigger binding and complete function definition.
SELECT t.tgname AS trigger_name,
       pg_catalog.pg_get_triggerdef(t.oid) AS trigger_definition,
       p.prosecdef AS security_definer,
       p.proconfig AS function_settings,
       pg_catalog.pg_get_functiondef(p.oid) AS function_definition
FROM pg_catalog.pg_trigger t
JOIN pg_catalog.pg_proc p ON p.oid = t.tgfoid
WHERE t.tgrelid = 'auth.users'::regclass
  AND NOT t.tgisinternal;

-- 2. Verify the actual profile role type, enum labels (if applicable), and checks.
SELECT pg_catalog.format_type(a.atttypid, a.atttypmod) AS role_type,
       (SELECT jsonb_agg(e.enumlabel ORDER BY e.enumsortorder)
        FROM pg_catalog.pg_enum e WHERE e.enumtypid = a.atttypid) AS enum_labels
FROM pg_catalog.pg_attribute a
WHERE a.attrelid = 'public.profiles'::regclass
  AND a.attname = 'role' AND NOT a.attisdropped;

SELECT con.conname, pg_catalog.pg_get_constraintdef(con.oid) AS definition
FROM pg_catalog.pg_constraint con
WHERE con.conrelid = 'public.profiles'::regclass;

-- 3. OPTIONAL: replace the placeholder with your own test signup email.
-- Returns only that account's IDs, requested/persisted role, and confirmation flag.
-- No password hashes, tokens, or full metadata are selected. Zero rows means the
-- supplied email has no Auth record; a local demo record is not a Supabase account.
SELECT u.id AS auth_user_id,
       u.raw_user_meta_data ->> 'role' AS requested_signup_role,
       p.role AS persisted_profile_role,
       p.id IS NOT NULL AS profile_exists,
       u.email_confirmed_at IS NOT NULL AS email_confirmed
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE lower(u.email) = lower('replace-with-your-test-email@example.com');
