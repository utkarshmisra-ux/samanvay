-- PROPOSAL ONLY. Review, then run manually; do not auto-apply.
-- Revised from live read-only inspection on 2026-11-03; requires SQL Editor role postgres.
-- No accounts, profiles, demo rows, or existing objects are deleted/reassigned.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

-- Prevent writes racing the duplicate check/index creation. Retry during a quiet
-- period if this lock times out. This is deliberately not a concurrent index build.
LOCK TABLE public.vendor_profiles IN SHARE ROW EXCLUSIVE MODE;

DO $preflight$
BEGIN
  IF current_user <> 'postgres' OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = current_user AND rolbypassrls
  ) THEN
    RAISE EXCEPTION 'Run manually as the reviewed postgres SQL Editor role';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.vendor_profiles
    WHERE owner_id IS NOT NULL AND is_demo IS FALSE
    GROUP BY owner_id HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate REAL vendor owners exist; no records were changed'
      USING HINT = 'Review real-business duplicates and approve resolution separately. Demo rows are not merged into real businesses. This migration never merges, deletes, or detaches them.';
  END IF;

  -- Reuse live safeguards, rather than installing a second conflicting trigger.
  -- These hashes fingerprint the reviewed definitions, not proof of runtime safety.
  IF EXISTS (
    SELECT 1 FROM (VALUES
      ('public.protect_vendor_trust_fields()'::regprocedure::oid, '25833caa8374b9000d03c39e8fcc4461'),
      ('public.prevent_profile_role_change()'::regprocedure::oid, '11968bbe1c43edced88e3915f983bf7a')
    ) expected(function_oid, definition_hash)
    JOIN pg_catalog.pg_proc p ON p.oid = expected.function_oid
    WHERE md5(pg_catalog.pg_get_functiondef(p.oid)) <> expected.definition_hash
      OR pg_catalog.pg_get_userbyid(p.proowner) <> 'postgres'
  ) THEN
    RAISE EXCEPTION 'An existing trust/role guard changed; re-inspect before applying';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger
    WHERE tgrelid = 'public.vendor_profiles'::regclass
      AND tgname = 'protect_vendor_trust_fields_trigger'
      AND tgfoid = 'public.protect_vendor_trust_fields()'::regprocedure
      AND tgtype = 19 AND tgenabled IN ('O','A')
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger
    WHERE tgrelid = 'public.profiles'::regclass
      AND tgname = 'prevent_profile_role_change_trigger'
      AND tgfoid = 'public.prevent_profile_role_change()'::regprocedure
      AND tgtype = 19 AND tgenabled IN ('O','A')
  ) THEN
    RAISE EXCEPTION 'Expected enabled row/BEFORE UPDATE guard bindings are missing';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_class c
    WHERE c.oid IN ('public.profiles'::regclass,
                    'public.vendor_profiles'::regclass,
                    'public.vendor_portfolio'::regclass,
                    'public.vendor_calendar_events'::regclass,
                    'storage.objects'::regclass)
      AND NOT c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'Expected RLS is disabled; inspect before applying this proposal';
  END IF;

  -- Live inspection verified date; fail on drift rather than reinterpret timestamps.
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute
    WHERE attrelid = 'public.vendor_calendar_events'::regclass
      AND attname = 'event_date' AND NOT attisdropped
      AND atttypid = 'date'::regtype
  ) THEN
    RAISE EXCEPTION 'Calendar event_date must be date; revise the proposal for the actual type';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'vendor-portfolios' AND name = 'vendor-portfolios'
      AND public IS TRUE AND file_size_limit = 5242880
      AND allowed_mime_types @> ARRAY['image/jpeg','image/png','image/webp']::text[]
      AND allowed_mime_types <@ ARRAY['image/jpeg','image/png','image/webp']::text[]
  ) THEN
    RAISE EXCEPTION 'Portfolio bucket differs from the verified public / 5 MiB / JPEG PNG WebP configuration';
  END IF;

  -- Policies do not confer SQL privileges. Do not grant bucket-wide object
  -- privileges blindly if this installation differs from standard Storage grants.
  IF NOT has_schema_privilege('authenticated', 'storage', 'USAGE')
     OR NOT has_table_privilege('authenticated', 'storage.objects', 'SELECT')
     OR NOT has_table_privilege('authenticated', 'storage.objects', 'INSERT')
     OR NOT has_table_privilege('authenticated', 'storage.objects', 'UPDATE')
     OR NOT has_table_privilege('authenticated', 'storage.objects', 'DELETE') THEN
    RAISE EXCEPTION 'Inspect missing authenticated Storage grants before proceeding';
  END IF;
END;
$preflight$;

-- One REAL business per owner. Owned/unowned demo and orphan rows stay untouched.
-- Existing trust-field guard prevents clients converting demo <-> real to evade it.
CREATE UNIQUE INDEX step119_vendor_profiles_one_real_owner
  ON public.vendor_profiles (owner_id)
  WHERE owner_id IS NOT NULL AND is_demo IS FALSE;

-- New names intentionally fail on collision rather than replace unknown helpers.
-- Do not add this schema to the PostgREST exposed-schemas configuration.
CREATE SCHEMA step119_vendor_security;
REVOKE ALL ON SCHEMA step119_vendor_security FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA step119_vendor_security TO anon, authenticated;

CREATE FUNCTION step119_vendor_security.is_vendor_actor()
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role::text = 'vendor'
  );
$function$;

-- Live IDs are UUIDs. Helpers use caller RLS; no elevated ownership lookup.
CREATE FUNCTION step119_vendor_security.owns_real_vendor(p_profile_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $function$
  SELECT step119_vendor_security.is_vendor_actor() AND EXISTS (
    SELECT 1 FROM public.vendor_profiles v
    WHERE v.id = p_profile_id AND v.owner_id = auth.uid()
      AND v.is_demo IS FALSE
  );
$function$;

CREATE FUNCTION step119_vendor_security.owns_portfolio_object(p_name text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = ''
AS $function$
BEGIN
  -- Validate before casting; malformed/foreign keys return false, not UUID errors.
  IF p_name IS NULL OR p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$' THEN
    RETURN false;
  END IF;
  RETURN step119_vendor_security.owns_real_vendor(pg_catalog.split_part(p_name, '/', 1)::uuid);
END;
$function$;

REVOKE ALL ON FUNCTION step119_vendor_security.is_vendor_actor() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION step119_vendor_security.owns_real_vendor(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION step119_vendor_security.owns_portfolio_object(text) FROM PUBLIC, anon, authenticated;
-- Boolean helpers return false for anon; no table rows or arbitrary identity input.
GRANT EXECUTE ON FUNCTION step119_vendor_security.is_vendor_actor() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION step119_vendor_security.owns_real_vendor(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION step119_vendor_security.owns_portfolio_object(text) TO anon, authenticated;

-- Keep existing public SELECT policy as the permissive prerequisite, but intersect
-- it with owner-only visibility. This retains SELECT privileges needed by existing
-- portfolio/calendar/quote/payment ownership subqueries, which already require
-- vp.owner_id = auth.uid(). No recursive helper is used in this SELECT policy.
-- Shoppers/anon get no base-table business rows; use the projected catalog RPC.
CREATE POLICY step119_profile_owner_read_cap ON public.vendor_profiles AS RESTRICTIVE
  FOR SELECT TO PUBLIC USING (owner_id = (SELECT auth.uid()));

-- Existing protect_vendor_trust_fields_trigger blocks UPDATE changes to verified,
-- is_demo and owner_id for application identities; do not replace or duplicate it.
CREATE POLICY step119_profile_insert_cap ON public.vendor_profiles AS RESTRICTIVE
  FOR INSERT TO PUBLIC WITH CHECK (
    owner_id = auth.uid() AND verified IS FALSE AND is_demo IS FALSE
    AND step119_vendor_security.is_vendor_actor()
  );
CREATE POLICY step119_profile_update_cap ON public.vendor_profiles AS RESTRICTIVE
  FOR UPDATE TO PUBLIC
  USING (owner_id = auth.uid() AND is_demo IS FALSE AND step119_vendor_security.is_vendor_actor())
  WITH CHECK (owner_id = auth.uid() AND is_demo IS FALSE AND step119_vendor_security.is_vendor_actor());

CREATE POLICY step119_portfolio_insert_cap ON public.vendor_portfolio AS RESTRICTIVE
  FOR INSERT TO PUBLIC WITH CHECK (step119_vendor_security.owns_real_vendor(vendor_profile_id));
CREATE POLICY step119_portfolio_update_cap ON public.vendor_portfolio AS RESTRICTIVE
  FOR UPDATE TO PUBLIC
  USING (step119_vendor_security.owns_real_vendor(vendor_profile_id))
  WITH CHECK (step119_vendor_security.owns_real_vendor(vendor_profile_id));
CREATE POLICY step119_portfolio_delete_cap ON public.vendor_portfolio AS RESTRICTIVE
  FOR DELETE TO PUBLIC USING (step119_vendor_security.owns_real_vendor(vendor_profile_id));

-- Owner reads remain private; no shopper SELECT policy is added to calendar rows.
-- Vendor writes in this step are manual events/blocks only. Existing booking rows
-- survive and cannot be inserted, altered, or deleted by the vendor API.
CREATE POLICY step119_calendar_select_cap ON public.vendor_calendar_events AS RESTRICTIVE
  FOR SELECT TO PUBLIC USING (step119_vendor_security.owns_real_vendor(vendor_profile_id));
CREATE POLICY step119_calendar_insert_cap ON public.vendor_calendar_events AS RESTRICTIVE
  FOR INSERT TO PUBLIC WITH CHECK (
    step119_vendor_security.owns_real_vendor(vendor_profile_id)
    AND event_type::text IN ('event', 'blocked')
  );
CREATE POLICY step119_calendar_update_cap ON public.vendor_calendar_events AS RESTRICTIVE
  FOR UPDATE TO PUBLIC
  USING (step119_vendor_security.owns_real_vendor(vendor_profile_id) AND event_type::text IN ('event', 'blocked'))
  WITH CHECK (step119_vendor_security.owns_real_vendor(vendor_profile_id) AND event_type::text IN ('event', 'blocked'));
CREATE POLICY step119_calendar_delete_cap ON public.vendor_calendar_events AS RESTRICTIVE
  FOR DELETE TO PUBLIC USING (
    step119_vendor_security.owns_real_vendor(vendor_profile_id)
    AND event_type::text IN ('event', 'blocked')
  );

-- Live authenticated DML/SELECT grants already exist; do not revoke SELECT since
-- policy subqueries need it. RLS now restricts rows, not access to the SQL relation.
-- TRUNCATE is not subject to RLS and is not needed by any vendor frontend workflow.
REVOKE TRUNCATE ON public.vendor_profiles, public.vendor_portfolio,
  public.vendor_calendar_events FROM PUBLIC, anon, authenticated;

-- Public bucket downloads do not authorize uploads or object metadata listing.
-- Owner-only metadata SELECT is also needed by Storage update/upsert/delete paths.
CREATE POLICY step119_storage_owner_select ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'vendor-portfolios' AND step119_vendor_security.owns_portfolio_object(name)
  );
CREATE POLICY step119_storage_owner_insert ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'vendor-portfolios' AND step119_vendor_security.owns_portfolio_object(name)
  );
CREATE POLICY step119_storage_owner_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'vendor-portfolios' AND step119_vendor_security.owns_portfolio_object(name))
  WITH CHECK (bucket_id = 'vendor-portfolios' AND step119_vendor_security.owns_portfolio_object(name));
CREATE POLICY step119_storage_owner_delete ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'vendor-portfolios' AND step119_vendor_security.owns_portfolio_object(name)
  );

-- Cap any older/broad permissive Storage policies for THIS bucket only. Predicates
-- are true for other buckets, preserving their existing access decisions.
CREATE POLICY step119_storage_select_cap ON storage.objects AS RESTRICTIVE
  FOR SELECT TO PUBLIC USING (
    bucket_id IS DISTINCT FROM 'vendor-portfolios' OR step119_vendor_security.owns_portfolio_object(name)
  );
CREATE POLICY step119_storage_insert_cap ON storage.objects AS RESTRICTIVE
  FOR INSERT TO PUBLIC WITH CHECK (
    bucket_id IS DISTINCT FROM 'vendor-portfolios' OR step119_vendor_security.owns_portfolio_object(name)
  );
CREATE POLICY step119_storage_update_cap ON storage.objects AS RESTRICTIVE
  FOR UPDATE TO PUBLIC
  USING (bucket_id IS DISTINCT FROM 'vendor-portfolios' OR step119_vendor_security.owns_portfolio_object(name))
  WITH CHECK (bucket_id IS DISTINCT FROM 'vendor-portfolios' OR step119_vendor_security.owns_portfolio_object(name));
CREATE POLICY step119_storage_delete_cap ON storage.objects AS RESTRICTIVE
  FOR DELETE TO PUBLIC USING (
    bucket_id IS DISTINCT FROM 'vendor-portfolios' OR step119_vendor_security.owns_portfolio_object(name)
  );

-- Privileged, fixed-shape read: bypass private calendar RLS only after checking
-- the caller's database role. Never return titles, customer details, or owner IDs.
-- Informational 'event' rows do NOT indicate unavailability.
CREATE FUNCTION public.step119_vendor_busy_dates(
  p_vendor_profile_id uuid, p_from date, p_to date
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role::text IN ('couple', 'planner')
  ) THEN
    RAISE EXCEPTION 'Couple or planner account required' USING ERRCODE = '42501';
  END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from OR p_to - p_from > 365 THEN
    RAISE EXCEPTION 'Provide an ordered date range of at most 366 days' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.vendor_profiles v
    WHERE v.id = p_vendor_profile_id AND v.owner_id IS NOT NULL AND v.is_demo IS FALSE
  ) THEN
    RAISE EXCEPTION 'Vendor unavailable' USING ERRCODE = '22023';
  END IF;
  RETURN (
    SELECT coalesce(jsonb_agg(d.event_date ORDER BY d.event_date), '[]'::jsonb)
    FROM (
      SELECT DISTINCT e.event_date
      FROM public.vendor_calendar_events e
      JOIN public.vendor_profiles v ON v.id = e.vendor_profile_id
      WHERE v.id = p_vendor_profile_id
        AND e.event_date BETWEEN p_from AND p_to
        AND e.event_type IN ('blocked', 'booking')
    ) d
  );
END;
$function$;

-- Safe catalog for authenticated shoppers. Base profile reads are now owner-only;
-- no owner IDs, contact names, phone/email, private titles, or demo flags are returned.
CREATE FUNCTION public.step119_vendor_catalog(p_limit integer DEFAULT 100, p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role::text IN ('couple', 'planner')
  ) THEN
    RAISE EXCEPTION 'Couple or planner account required' USING ERRCODE = '42501';
  END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 100 OR p_offset IS NULL OR p_offset < 0 THEN
    RAISE EXCEPTION 'Invalid catalog page' USING ERRCODE = '22023';
  END IF;
  RETURN (
    SELECT coalesce(jsonb_agg(to_jsonb(v) ORDER BY v.id), '[]'::jsonb)
    FROM (
      SELECT id, business_name, category, city,
             years_experience, weddings_completed, description, starting_price, verified
      FROM public.vendor_profiles
      WHERE is_demo IS FALSE AND owner_id IS NOT NULL
      ORDER BY id LIMIT p_limit OFFSET p_offset
    ) v
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.step119_vendor_busy_dates(uuid,date,date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.step119_vendor_catalog(integer,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.step119_vendor_busy_dates(uuid,date,date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.step119_vendor_catalog(integer,integer) TO authenticated;

-- Do not ALTER default privileges globally, expose the private helper schema,
-- change bucket settings, seed data, or change any wedding/member/task policy.
COMMIT;
