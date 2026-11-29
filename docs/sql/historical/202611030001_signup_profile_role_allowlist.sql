-- Review and run manually in Supabase SQL Editor. Not executed by this change.
-- Replaces the verified function used by the existing on_auth_user_created trigger.
-- Existing profiles, accounts, trigger bindings, function grants, and RLS stay intact.
BEGIN;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  -- Resolve the actual column type without assuming text versus an enum.
  profile_role public.profiles.role%TYPE;
BEGIN
  -- Signup metadata is user controlled. Only these public signup roles are allowed;
  -- never accept arbitrary values such as admin, nor use metadata for later access.
  CASE new.raw_user_meta_data ->> 'role'
    WHEN 'couple' THEN profile_role := 'couple';
    WHEN 'planner' THEN profile_role := 'planner';
    WHEN 'vendor' THEN profile_role := 'vendor';
    ELSE profile_role := 'couple';
  END CASE;

  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data ->> 'full_name', ''),
    profile_role
  );
  RETURN new;
END;
$function$;

COMMIT;
