-- REVISED LOCAL PROPOSAL 2026-11-05; NOT EXECUTED. Supersedes original for future approval.
-- Sole behavior change: replace redundant managed Auth ENABLE with enabled-state assertion.
-- STAGING ONLY: REVIEWED-SOURCE SCHEMA RENDER, NOT APPLIED OR RUNTIME-VALIDATED.
-- Intended target: nsazrpclkscyzicgmrif. NEVER the original project (identifier omitted in this public copy).
-- Source: original project's read-only catalog, PostgreSQL 17.11.
-- Capture SHA-256: ffcfe83bff83e2a5dd189597ea182fa94dd03b763bbd86a1f69be8a62de9eaaf
-- Complete POST-Step-119 route: do NOT replay patch 001/002 afterwards.
-- No customer/account/object rows, secrets, default-ACL reset or managed schema recreation.
-- Only custom signup trigger and Step119 object policies touch managed relations.
-- Operator must independently verify target connection; the GUC is an attestation,
-- not live project identification and NEVER an application authorization flag.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
SET LOCAL search_path=pg_catalog,public;
DO $preflight$
BEGIN
 IF current_user<>'postgres' OR NOT EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname=current_user AND rolbypassrls) THEN RAISE EXCEPTION 'Reviewed postgres deployment required'; END IF;
 IF current_setting('samanvay.stage_target_ref',true) IS DISTINCT FROM 'nsazrpclkscyzicgmrif' THEN RAISE EXCEPTION 'Explicit verified staging-target attestation required'; END IF;
 IF current_setting('server_version_num')::int NOT BETWEEN 170000 AND 179999 THEN RAISE EXCEPTION 'Re-review baseline for this PostgreSQL major'; END IF;
 IF to_regclass('auth.users') IS NULL OR to_regclass('storage.objects') IS NULL OR to_regclass('storage.buckets') IS NULL THEN RAISE EXCEPTION 'Managed Auth/Storage dependencies missing'; END IF;
 IF to_regnamespace('step119_vendor_security') IS NOT NULL THEN RAISE EXCEPTION 'Helper schema exists: inspect rather than overwrite'; END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f') AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_depend d WHERE d.classid='pg_catalog.pg_class'::regclass AND d.objid=c.oid AND d.deptype='e')) THEN RAISE EXCEPTION 'Nonempty application schema: reviewed restore required'; END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname=ANY(ARRAY['create_wedding_with_plan','handle_new_user','is_wedding_member','prevent_profile_role_change','protect_quote_fields','protect_quote_payment_fields','protect_vendor_trust_fields','protect_wedding_vendor_payment','save_task_with_dependencies','step119_vendor_busy_dates','step119_vendor_catalog','validate_quote_transition'])) THEN RAISE EXCEPTION 'Application function collision'; END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_trigger WHERE tgrelid='auth.users'::regclass AND tgname='on_auth_user_created') OR EXISTS(SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname LIKE 'step119_%') THEN RAISE EXCEPTION 'Custom Auth/Storage object collision'; END IF;
 IF NOT has_schema_privilege('authenticated','public','USAGE') OR NOT has_schema_privilege('anon','public','USAGE') OR NOT has_schema_privilege('authenticated','storage','USAGE') THEN RAISE EXCEPTION 'Required target schema grants missing'; END IF;
 IF has_schema_privilege('anon','public','CREATE') OR has_schema_privilege('authenticated','public','CREATE') THEN RAISE EXCEPTION 'Untrusted schema CREATE is unsafe'; END IF;
 IF EXISTS(SELECT 1 FROM unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) AS p(privilege) WHERE NOT has_table_privilege('authenticated','storage.objects',p.privilege)) THEN RAISE EXCEPTION 'Review each target Storage grant'; END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname IN ('anon','authenticated') AND (rolsuper OR rolbypassrls OR rolcreaterole)) OR EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members WHERE member IN ('anon'::regrole::oid,'authenticated'::regrole::oid)) THEN RAISE EXCEPTION 'Unexpected privileged application role/membership'; END IF;
 IF NOT has_table_privilege('postgres','auth.users','TRIGGER') THEN RAISE EXCEPTION 'Custom signup trigger privilege missing'; END IF;
 IF EXISTS(SELECT 1 FROM auth.users) THEN RAISE EXCEPTION 'Existing staging Auth accounts require separately reviewed provisioning'; END IF;
END; $preflight$;
CREATE SCHEMA step119_vendor_security AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA step119_vendor_security FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE public."chat_messages" (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "wedding_id" uuid NOT NULL,
 "sender_id" uuid,
 "role" text NOT NULL,
 "message_text" text NOT NULL,
 "cards" jsonb DEFAULT '[]'::jsonb NOT NULL,
 "proposal" jsonb,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."chat_messages" ENABLE ROW LEVEL SECURITY;

CREATE TABLE public."milestones" (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "wedding_id" uuid NOT NULL,
 "title" text NOT NULL,
 "description" text DEFAULT ''::text NOT NULL,
 "target_date" date,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."milestones" ENABLE ROW LEVEL SECURITY;

CREATE TABLE public."profiles" (
 "id" uuid NOT NULL,
 "full_name" text DEFAULT ''::text NOT NULL,
 "role" text DEFAULT 'couple'::text NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."profiles" ENABLE ROW LEVEL SECURITY;

CREATE TABLE public."quote_payments" (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "quote_id" uuid NOT NULL,
 "description" text NOT NULL,
 "amount" numeric(14,2) NOT NULL,
 "due_date" date NOT NULL,
 "status" text DEFAULT 'Pending'::text NOT NULL,
 "paid_date" date,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."quote_payments" ENABLE ROW LEVEL SECURITY;

CREATE TABLE public."quotes" (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "vendor_profile_id" uuid NOT NULL,
 "wedding_id" uuid NOT NULL,
 "requester_id" uuid NOT NULL,
 "requester_role" text NOT NULL,
 "requester_name" text NOT NULL,
 "couple_names" text NOT NULL,
 "event_date" date NOT NULL,
 "ceremony" text,
 "message" text DEFAULT ''::text NOT NULL,
 "status" text DEFAULT 'Pending'::text NOT NULL,
 "service" text,
 "price" numeric(14,2),
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."quotes" ENABLE ROW LEVEL SECURITY;

CREATE TABLE public."task_dependencies" (
 "task_id" uuid NOT NULL,
 "depends_on_task_id" uuid NOT NULL,
 "wedding_id" uuid NOT NULL
);

ALTER TABLE public."task_dependencies" ENABLE ROW LEVEL SECURITY;

CREATE TABLE public."tasks" (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "wedding_id" uuid NOT NULL,
 "milestone_id" uuid,
 "ceremony" text,
 "title" text NOT NULL,
 "description" text DEFAULT ''::text NOT NULL,
 "owner" text DEFAULT ''::text NOT NULL,
 "due_date" date,
 "priority" text DEFAULT 'Medium'::text NOT NULL,
 "status" text DEFAULT 'Not Started'::text NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "vendor_id" uuid
);

ALTER TABLE public."tasks" ENABLE ROW LEVEL SECURITY;

CREATE TABLE public."vendor_calendar_events" (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "vendor_profile_id" uuid NOT NULL,
 "event_date" date NOT NULL,
 "title" text DEFAULT ''::text NOT NULL,
 "event_type" text DEFAULT 'event'::text NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."vendor_calendar_events" ENABLE ROW LEVEL SECURITY;

CREATE TABLE public."vendor_portfolio" (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "vendor_profile_id" uuid NOT NULL,
 "image_url" text NOT NULL,
 "caption" text DEFAULT ''::text NOT NULL,
 "display_order" integer DEFAULT 0 NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."vendor_portfolio" ENABLE ROW LEVEL SECURITY;

CREATE TABLE public."vendor_profiles" (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "owner_id" uuid,
 "business_name" text NOT NULL,
 "category" text NOT NULL,
 "city" text NOT NULL,
 "contact_name" text NOT NULL,
 "phone" text,
 "email" text,
 "years_experience" integer DEFAULT 0 NOT NULL,
 "weddings_completed" integer DEFAULT 0 NOT NULL,
 "description" text DEFAULT ''::text NOT NULL,
 "starting_price" numeric(14,2) DEFAULT 0 NOT NULL,
 "verified" boolean DEFAULT false NOT NULL,
 "is_demo" boolean DEFAULT false NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."vendor_profiles" ENABLE ROW LEVEL SECURITY;

CREATE TABLE public."wedding_members" (
 "wedding_id" uuid NOT NULL,
 "user_id" uuid NOT NULL,
 "member_role" text NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."wedding_members" ENABLE ROW LEVEL SECURITY;

CREATE TABLE public."wedding_vendor_payments" (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "wedding_vendor_id" uuid NOT NULL,
 "description" text NOT NULL,
 "amount" numeric(14,2) NOT NULL,
 "due_date" date NOT NULL,
 "status" text DEFAULT 'Pending'::text NOT NULL,
 "paid_date" date,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."wedding_vendor_payments" ENABLE ROW LEVEL SECURITY;

CREATE TABLE public."wedding_vendors" (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "wedding_id" uuid NOT NULL,
 "vendor_profile_id" uuid,
 "name" text NOT NULL,
 "category" text NOT NULL,
 "contact_name" text,
 "phone" text,
 "email" text,
 "status" text DEFAULT 'Researching'::text NOT NULL,
 "quoted_amount" numeric(14,2) DEFAULT 0 NOT NULL,
 "agreed_amount" numeric(14,2) DEFAULT 0 NOT NULL,
 "ceremony" text,
 "notes" text DEFAULT ''::text NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."wedding_vendors" ENABLE ROW LEVEL SECURITY;

CREATE TABLE public."weddings" (
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "owner_id" uuid NOT NULL,
 "couple_names" text NOT NULL,
 "client_name" text,
 "contact_email" text,
 "wedding_date" date NOT NULL,
 "location" text NOT NULL,
 "guests" integer DEFAULT 0 NOT NULL,
 "budget" numeric(14,2) DEFAULT 0 NOT NULL,
 "style" text,
 "planning_start" date,
 "ceremonies" jsonb DEFAULT '[]'::jsonb NOT NULL,
 "priorities" jsonb DEFAULT '[]'::jsonb NOT NULL,
 "notes" text,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public."weddings" ENABLE ROW LEVEL SECURITY;

ALTER TABLE public."chat_messages" ADD CONSTRAINT "chat_messages_pkey" PRIMARY KEY (id);

ALTER TABLE public."chat_messages" ADD CONSTRAINT "chat_messages_role_check" CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text])));

ALTER TABLE public."milestones" ADD CONSTRAINT "milestones_id_wedding_unique" UNIQUE (id, wedding_id);

ALTER TABLE public."milestones" ADD CONSTRAINT "milestones_pkey" PRIMARY KEY (id);

ALTER TABLE public."profiles" ADD CONSTRAINT "profiles_pkey" PRIMARY KEY (id);

ALTER TABLE public."profiles" ADD CONSTRAINT "profiles_role_check" CHECK ((role = ANY (ARRAY['couple'::text, 'planner'::text, 'vendor'::text])));

ALTER TABLE public."quote_payments" ADD CONSTRAINT "paid_date_consistency" CHECK ((((status = 'Pending'::text) AND (paid_date IS NULL)) OR ((status = 'Paid'::text) AND (paid_date IS NOT NULL))));

ALTER TABLE public."quote_payments" ADD CONSTRAINT "quote_payments_amount_check" CHECK ((amount >= (0)::numeric));

ALTER TABLE public."quote_payments" ADD CONSTRAINT "quote_payments_pkey" PRIMARY KEY (id);

ALTER TABLE public."quote_payments" ADD CONSTRAINT "quote_payments_status_check" CHECK ((status = ANY (ARRAY['Pending'::text, 'Paid'::text])));

ALTER TABLE public."quotes" ADD CONSTRAINT "quotes_pkey" PRIMARY KEY (id);

ALTER TABLE public."quotes" ADD CONSTRAINT "quotes_price_check" CHECK ((price >= (0)::numeric));

ALTER TABLE public."quotes" ADD CONSTRAINT "quotes_requester_role_check" CHECK ((requester_role = ANY (ARRAY['couple'::text, 'planner'::text])));

ALTER TABLE public."quotes" ADD CONSTRAINT "quotes_status_check" CHECK ((status = ANY (ARRAY['Pending'::text, 'Sent'::text, 'Accepted'::text, 'Rejected'::text])));

ALTER TABLE public."task_dependencies" ADD CONSTRAINT "task_dependencies_check" CHECK ((task_id <> depends_on_task_id));

ALTER TABLE public."task_dependencies" ADD CONSTRAINT "task_dependencies_pkey" PRIMARY KEY (task_id, depends_on_task_id);

ALTER TABLE public."tasks" ADD CONSTRAINT "tasks_id_wedding_unique" UNIQUE (id, wedding_id);

ALTER TABLE public."tasks" ADD CONSTRAINT "tasks_pkey" PRIMARY KEY (id);

ALTER TABLE public."tasks" ADD CONSTRAINT "tasks_priority_check" CHECK ((priority = ANY (ARRAY['Low'::text, 'Medium'::text, 'High'::text])));

ALTER TABLE public."tasks" ADD CONSTRAINT "tasks_status_check" CHECK ((status = ANY (ARRAY['Not Started'::text, 'In Progress'::text, 'Blocked'::text, 'Completed'::text])));

ALTER TABLE public."vendor_calendar_events" ADD CONSTRAINT "vendor_calendar_events_event_type_check" CHECK ((event_type = ANY (ARRAY['event'::text, 'blocked'::text, 'booking'::text])));

ALTER TABLE public."vendor_calendar_events" ADD CONSTRAINT "vendor_calendar_events_pkey" PRIMARY KEY (id);

ALTER TABLE public."vendor_portfolio" ADD CONSTRAINT "vendor_portfolio_pkey" PRIMARY KEY (id);

ALTER TABLE public."vendor_profiles" ADD CONSTRAINT "vendor_profiles_category_check" CHECK ((category = ANY (ARRAY['Venue'::text, 'Catering'::text, 'Photography'::text, 'Decoration'::text, 'Makeup'::text, 'Mehendi'::text, 'Entertainment'::text, 'Transportation'::text, 'Accommodation'::text, 'Other'::text])));

ALTER TABLE public."vendor_profiles" ADD CONSTRAINT "vendor_profiles_pkey" PRIMARY KEY (id);

ALTER TABLE public."vendor_profiles" ADD CONSTRAINT "vendor_profiles_starting_price_check" CHECK ((starting_price >= (0)::numeric));

ALTER TABLE public."vendor_profiles" ADD CONSTRAINT "vendor_profiles_weddings_completed_check" CHECK ((weddings_completed >= 0));

ALTER TABLE public."vendor_profiles" ADD CONSTRAINT "vendor_profiles_years_experience_check" CHECK ((years_experience >= 0));

ALTER TABLE public."wedding_members" ADD CONSTRAINT "wedding_members_member_role_check" CHECK ((member_role = ANY (ARRAY['couple'::text, 'planner'::text])));

ALTER TABLE public."wedding_members" ADD CONSTRAINT "wedding_members_pkey" PRIMARY KEY (wedding_id, user_id);

ALTER TABLE public."wedding_vendor_payments" ADD CONSTRAINT "wedding_vendor_payment_date_consistency" CHECK ((((status = 'Pending'::text) AND (paid_date IS NULL)) OR ((status = 'Paid'::text) AND (paid_date IS NOT NULL))));

ALTER TABLE public."wedding_vendor_payments" ADD CONSTRAINT "wedding_vendor_payments_amount_check" CHECK ((amount >= (0)::numeric));

ALTER TABLE public."wedding_vendor_payments" ADD CONSTRAINT "wedding_vendor_payments_pkey" PRIMARY KEY (id);

ALTER TABLE public."wedding_vendor_payments" ADD CONSTRAINT "wedding_vendor_payments_status_check" CHECK ((status = ANY (ARRAY['Pending'::text, 'Paid'::text])));

ALTER TABLE public."wedding_vendors" ADD CONSTRAINT "wedding_vendors_agreed_amount_check" CHECK ((agreed_amount >= (0)::numeric));

ALTER TABLE public."wedding_vendors" ADD CONSTRAINT "wedding_vendors_category_check" CHECK ((category = ANY (ARRAY['Venue'::text, 'Catering'::text, 'Photography'::text, 'Decoration'::text, 'Makeup'::text, 'Mehendi'::text, 'Entertainment'::text, 'Transportation'::text, 'Accommodation'::text, 'Other'::text])));

ALTER TABLE public."wedding_vendors" ADD CONSTRAINT "wedding_vendors_id_wedding_unique" UNIQUE (id, wedding_id);

ALTER TABLE public."wedding_vendors" ADD CONSTRAINT "wedding_vendors_pkey" PRIMARY KEY (id);

ALTER TABLE public."wedding_vendors" ADD CONSTRAINT "wedding_vendors_quoted_amount_check" CHECK ((quoted_amount >= (0)::numeric));

ALTER TABLE public."wedding_vendors" ADD CONSTRAINT "wedding_vendors_status_check" CHECK ((status = ANY (ARRAY['Researching'::text, 'Contacted'::text, 'Negotiating'::text, 'Confirmed'::text, 'Cancelled'::text])));

ALTER TABLE public."weddings" ADD CONSTRAINT "weddings_budget_check" CHECK ((budget >= (0)::numeric));

ALTER TABLE public."weddings" ADD CONSTRAINT "weddings_guests_check" CHECK ((guests >= 0));

ALTER TABLE public."weddings" ADD CONSTRAINT "weddings_pkey" PRIMARY KEY (id);

ALTER TABLE public."chat_messages" ADD CONSTRAINT "chat_messages_sender_id_fkey" FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE public."chat_messages" ADD CONSTRAINT "chat_messages_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE;

ALTER TABLE public."milestones" ADD CONSTRAINT "milestones_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE;

ALTER TABLE public."profiles" ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public."quote_payments" ADD CONSTRAINT "quote_payments_quote_id_fkey" FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE;

ALTER TABLE public."quotes" ADD CONSTRAINT "quotes_requester_id_fkey" FOREIGN KEY (requester_id) REFERENCES profiles(id);

ALTER TABLE public."quotes" ADD CONSTRAINT "quotes_vendor_profile_id_fkey" FOREIGN KEY (vendor_profile_id) REFERENCES vendor_profiles(id);

ALTER TABLE public."quotes" ADD CONSTRAINT "quotes_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE;

ALTER TABLE public."task_dependencies" ADD CONSTRAINT "dependency_parent_same_wedding" FOREIGN KEY (depends_on_task_id, wedding_id) REFERENCES tasks(id, wedding_id) ON DELETE CASCADE;

ALTER TABLE public."task_dependencies" ADD CONSTRAINT "dependency_task_same_wedding" FOREIGN KEY (task_id, wedding_id) REFERENCES tasks(id, wedding_id) ON DELETE CASCADE;

ALTER TABLE public."task_dependencies" ADD CONSTRAINT "task_dependencies_depends_on_task_id_fkey" FOREIGN KEY (depends_on_task_id) REFERENCES tasks(id) ON DELETE CASCADE;

ALTER TABLE public."task_dependencies" ADD CONSTRAINT "task_dependencies_task_id_fkey" FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;

ALTER TABLE public."tasks" ADD CONSTRAINT "tasks_milestone_id_fkey" FOREIGN KEY (milestone_id) REFERENCES milestones(id) ON DELETE SET NULL;

ALTER TABLE public."tasks" ADD CONSTRAINT "tasks_milestone_same_wedding" FOREIGN KEY (milestone_id, wedding_id) REFERENCES milestones(id, wedding_id);

ALTER TABLE public."tasks" ADD CONSTRAINT "tasks_vendor_same_wedding" FOREIGN KEY (vendor_id, wedding_id) REFERENCES wedding_vendors(id, wedding_id);

ALTER TABLE public."tasks" ADD CONSTRAINT "tasks_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE;

ALTER TABLE public."vendor_calendar_events" ADD CONSTRAINT "vendor_calendar_events_vendor_profile_id_fkey" FOREIGN KEY (vendor_profile_id) REFERENCES vendor_profiles(id) ON DELETE CASCADE;

ALTER TABLE public."vendor_portfolio" ADD CONSTRAINT "vendor_portfolio_vendor_profile_id_fkey" FOREIGN KEY (vendor_profile_id) REFERENCES vendor_profiles(id) ON DELETE CASCADE;

ALTER TABLE public."vendor_profiles" ADD CONSTRAINT "vendor_profiles_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE public."wedding_members" ADD CONSTRAINT "wedding_members_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE public."wedding_members" ADD CONSTRAINT "wedding_members_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE;

ALTER TABLE public."wedding_vendor_payments" ADD CONSTRAINT "wedding_vendor_payments_wedding_vendor_id_fkey" FOREIGN KEY (wedding_vendor_id) REFERENCES wedding_vendors(id) ON DELETE CASCADE;

ALTER TABLE public."wedding_vendors" ADD CONSTRAINT "wedding_vendors_vendor_profile_id_fkey" FOREIGN KEY (vendor_profile_id) REFERENCES vendor_profiles(id) ON DELETE SET NULL;

ALTER TABLE public."wedding_vendors" ADD CONSTRAINT "wedding_vendors_wedding_id_fkey" FOREIGN KEY (wedding_id) REFERENCES weddings(id) ON DELETE CASCADE;

ALTER TABLE public."weddings" ADD CONSTRAINT "weddings_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id);

CREATE INDEX idx_chat_messages_wedding_created ON public.chat_messages USING btree (wedding_id, created_at);

CREATE INDEX idx_milestones_wedding ON public.milestones USING btree (wedding_id);

CREATE INDEX idx_quote_payments_quote ON public.quote_payments USING btree (quote_id);

CREATE INDEX idx_quotes_requester ON public.quotes USING btree (requester_id);

CREATE INDEX idx_quotes_vendor ON public.quotes USING btree (vendor_profile_id);

CREATE INDEX idx_quotes_wedding ON public.quotes USING btree (wedding_id);

CREATE INDEX idx_dependencies_wedding ON public.task_dependencies USING btree (wedding_id);

CREATE INDEX idx_tasks_vendor ON public.tasks USING btree (vendor_id);

CREATE INDEX idx_tasks_wedding ON public.tasks USING btree (wedding_id);

CREATE INDEX idx_vendor_calendar_profile_date ON public.vendor_calendar_events USING btree (vendor_profile_id, event_date);

CREATE INDEX idx_vendor_portfolio_profile ON public.vendor_portfolio USING btree (vendor_profile_id);

CREATE INDEX idx_vendor_profiles_category_city ON public.vendor_profiles USING btree (category, city);

CREATE INDEX idx_vendor_profiles_owner ON public.vendor_profiles USING btree (owner_id);

CREATE UNIQUE INDEX step119_vendor_profiles_one_real_owner ON public.vendor_profiles USING btree (owner_id) WHERE ((owner_id IS NOT NULL) AND (is_demo IS FALSE));

CREATE INDEX idx_wedding_members_user ON public.wedding_members USING btree (user_id);

CREATE INDEX idx_wedding_vendor_payments_vendor ON public.wedding_vendor_payments USING btree (wedding_vendor_id);

CREATE INDEX idx_wedding_vendors_profile ON public.wedding_vendors USING btree (vendor_profile_id);

CREATE INDEX idx_wedding_vendors_wedding ON public.wedding_vendors USING btree (wedding_id);

CREATE OR REPLACE FUNCTION public.create_wedding_with_plan(p_wedding jsonb, p_milestones jsonb, p_tasks jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid;
  v_wedding_id uuid;
  v_milestone jsonb;
  v_task jsonb;
  v_dependency text;
  v_milestone_map jsonb := '{}'::jsonb;
  v_task_map jsonb := '{}'::jsonb;
  v_new_id uuid;
  v_milestone_id uuid;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.weddings (
    owner_id, couple_names, client_name, contact_email,
    wedding_date, location, guests, budget, style,
    planning_start, ceremonies, priorities, notes
  )
  VALUES (
    v_user_id,
    p_wedding->>'coupleNames',
    NULLIF(p_wedding->>'clientName', ''),
    NULLIF(p_wedding->>'contactEmail', ''),
    (p_wedding->>'date')::date,
    p_wedding->>'location',
    (p_wedding->>'guests')::integer,
    (p_wedding->>'budget')::numeric,
    p_wedding->>'style',
    (p_wedding->>'planningStart')::date,
    COALESCE(p_wedding->'ceremonies', '[]'::jsonb),
    COALESCE(p_wedding->'priorities', '[]'::jsonb),
    NULLIF(p_wedding->>'notes', '')
  )
  RETURNING id INTO v_wedding_id;

  FOR v_milestone IN
    SELECT value FROM jsonb_array_elements(p_milestones)
  LOOP
    INSERT INTO public.milestones (
      wedding_id, title, description, target_date
    )
    VALUES (
      v_wedding_id,
      v_milestone->>'title',
      COALESCE(v_milestone->>'description', ''),
      NULLIF(v_milestone->>'targetDate', '')::date
    )
    RETURNING id INTO v_new_id;

    v_milestone_map := v_milestone_map ||
      jsonb_build_object(v_milestone->>'id', v_new_id::text);
  END LOOP;

  FOR v_task IN
    SELECT value FROM jsonb_array_elements(p_tasks)
  LOOP
    v_milestone_id := NULL;

    IF NULLIF(v_task->>'milestoneId', '') IS NOT NULL THEN
      v_milestone_id :=
        (v_milestone_map->>(v_task->>'milestoneId'))::uuid;

      IF v_milestone_id IS NULL THEN
        RAISE EXCEPTION 'Unknown milestone ID for task';
      END IF;
    END IF;

    INSERT INTO public.tasks (
      wedding_id, milestone_id, ceremony, title,
      description, owner, due_date, priority, status
    )
    VALUES (
      v_wedding_id,
      v_milestone_id,
      NULLIF(v_task->>'ceremony', ''),
      v_task->>'title',
      COALESCE(v_task->>'description', ''),
      COALESCE(v_task->>'owner', ''),
      NULLIF(v_task->>'dueDate', '')::date,
      COALESCE(v_task->>'priority', 'Medium'),
      COALESCE(v_task->>'status', 'Not Started')
    )
    RETURNING id INTO v_new_id;

    v_task_map := v_task_map ||
      jsonb_build_object(v_task->>'id', v_new_id::text);
  END LOOP;

  FOR v_task IN
    SELECT value FROM jsonb_array_elements(p_tasks)
  LOOP
    FOR v_dependency IN
      SELECT value #>> '{}'
      FROM jsonb_array_elements(
        COALESCE(v_task->'dependsOn', '[]'::jsonb)
      )
    LOOP
      IF NOT (v_task_map ? v_dependency) THEN
        RAISE EXCEPTION 'Unknown dependency task ID';
      END IF;

      INSERT INTO public.task_dependencies (
        wedding_id, task_id, depends_on_task_id
      )
      VALUES (
        v_wedding_id,
        (v_task_map->>(v_task->>'id'))::uuid,
        (v_task_map->>v_dependency)::uuid
      );
    END LOOP;
  END LOOP;

  RETURN v_wedding_id;
END;
$function$;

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

CREATE OR REPLACE FUNCTION public.is_wedding_member(p_wedding_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.wedding_members wm
    where wm.wedding_id = p_wedding_id
      and wm.user_id = (select auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION public.prevent_profile_role_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.role is distinct from old.role then
    if auth.uid() is not null then
      raise exception 'Profile role cannot be changed directly';
    end if;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_quote_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  -- Apply these restrictions to authenticated application users.
  if (select auth.uid()) is not null then

    if new.vendor_profile_id is distinct from old.vendor_profile_id
       or new.wedding_id is distinct from old.wedding_id
       or new.requester_id is distinct from old.requester_id
       or new.requester_role is distinct from old.requester_role
       or new.requester_name is distinct from old.requester_name
       or new.couple_names is distinct from old.couple_names
       or new.event_date is distinct from old.event_date
       or new.ceremony is distinct from old.ceremony
       or new.message is distinct from old.message
       or new.created_at is distinct from old.created_at then

      raise exception
        'Quotation request details cannot be modified by the vendor';

    end if;

  end if;

  new.updated_at = now();

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_quote_payment_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if (select auth.uid()) is not null then

    -- Prevent changing the payment's identity,
    -- quotation, amount, or original due date.
    if new.id is distinct from old.id
       or new.quote_id is distinct from old.quote_id
       or new.amount is distinct from old.amount
       or new.due_date is distinct from old.due_date
       or new.created_at is distinct from old.created_at then

      raise exception
        'Payment identity, amount and due date cannot be modified directly';

    end if;

    -- Prevent marking payments as Paid directly.
    -- Later, verified gateway callbacks or a trusted
    -- backend workflow will handle this transition.
    if new.status is distinct from old.status
       or new.paid_date is distinct from old.paid_date then

      raise exception
        'Payment status must be updated through an approved workflow';

    end if;

  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_vendor_trust_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is not null then
    if new.verified is distinct from old.verified
       or new.is_demo is distinct from old.is_demo
       or new.owner_id is distinct from old.owner_id then
      raise exception
        'Vendor verification, demo status and ownership cannot be changed directly';
    end if;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_wedding_vendor_payment()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if (select auth.uid()) is not null then

    -- Protect payment identity and financial details
    if new.id is distinct from old.id
       or new.wedding_vendor_id is distinct from old.wedding_vendor_id
       or new.amount is distinct from old.amount
       or new.due_date is distinct from old.due_date
       or new.created_at is distinct from old.created_at then

      raise exception
        'Payment identity, amount and due date cannot be changed directly';

    end if;

    -- Prevent changing a paid payment back to pending
    if old.status = 'Paid'
       and new.status <> 'Paid' then

      raise exception
        'A paid payment cannot be reverted directly';

    end if;

    -- Require a paid date for manual payment confirmation
    if old.status = 'Pending'
       and new.status = 'Paid'
       and new.paid_date is null then

      raise exception
        'A paid date is required';

    end if;

    -- Preserve the date once a payment is recorded as paid
    if old.status = 'Paid'
       and new.paid_date is distinct from old.paid_date then

      raise exception
        'Paid date cannot be modified directly';

    end if;

  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.save_task_with_dependencies(p_task jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  v_task_id uuid;
  v_wedding_id uuid;
  v_dependency text;
  v_dependency_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_task_id := (p_task->>'id')::uuid;
  v_wedding_id := (p_task->>'weddingId')::uuid;

  IF v_task_id IS NULL OR v_wedding_id IS NULL THEN
    RAISE EXCEPTION 'Task ID and wedding ID are required';
  END IF;

  IF jsonb_typeof(COALESCE(p_task->'dependsOn', '[]'::jsonb))
     <> 'array' THEN
    RAISE EXCEPTION 'dependsOn must be an array';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.weddings
    WHERE id = v_wedding_id
      AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Wedding not found or access denied';
  END IF;

  INSERT INTO public.tasks (
    id, wedding_id, milestone_id, ceremony,
    title, description, owner, due_date,
    priority, status, vendor_id
  )
  VALUES (
    v_task_id,
    v_wedding_id,
    NULLIF(p_task->>'milestoneId', '')::uuid,
    NULLIF(p_task->>'ceremony', ''),
    p_task->>'title',
    COALESCE(p_task->>'description', ''),
    COALESCE(p_task->>'owner', ''),
    NULLIF(p_task->>'dueDate', '')::date,
    COALESCE(p_task->>'priority', 'Medium'),
    COALESCE(p_task->>'status', 'Not Started'),
    NULLIF(p_task->>'vendorId', '')::uuid
  )
  ON CONFLICT (id)
  DO UPDATE SET
    milestone_id = EXCLUDED.milestone_id,
    ceremony = EXCLUDED.ceremony,
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    owner = EXCLUDED.owner,
    due_date = EXCLUDED.due_date,
    priority = EXCLUDED.priority,
    status = EXCLUDED.status,
    vendor_id = EXCLUDED.vendor_id
  WHERE tasks.wedding_id = EXCLUDED.wedding_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task could not be saved';
  END IF;

  DELETE FROM public.task_dependencies
  WHERE task_id = v_task_id
    AND wedding_id = v_wedding_id;

  FOR v_dependency IN
    SELECT value #>> '{}'
    FROM jsonb_array_elements(
      COALESCE(p_task->'dependsOn', '[]'::jsonb)
    )
  LOOP
    v_dependency_id := v_dependency::uuid;

    IF v_dependency_id = v_task_id THEN
      RAISE EXCEPTION 'A task cannot depend on itself';
    END IF;

    INSERT INTO public.task_dependencies (
      wedding_id, task_id, depends_on_task_id
    )
    VALUES (
      v_wedding_id, v_task_id, v_dependency_id
    );
  END LOOP;

  RETURN v_task_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.step119_vendor_busy_dates(p_vendor_profile_id uuid, p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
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

CREATE OR REPLACE FUNCTION public.step119_vendor_catalog(p_limit integer DEFAULT 100, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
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

CREATE OR REPLACE FUNCTION public.validate_quote_transition()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  -- Only apply restrictions to authenticated app users
  if (select auth.uid()) is not null then

    -- Vendor may submit a quote: Pending -> Sent
    if old.status = 'Pending'
       and new.status = 'Sent' then
      if new.price is null or new.service is null
         or btrim(new.service) = '' then
        raise exception
          'A sent quotation requires a service and price';
      end if;

    -- Vendor may edit an already sent quotation
    elsif old.status = 'Sent'
          and new.status = 'Sent' then
      if new.price is null or new.service is null
         or btrim(new.service) = '' then
        raise exception
          'A sent quotation requires a service and price';
      end if;

    else
      raise exception
        'Quotation status transition is not permitted';
    end if;

  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION step119_vendor_security.is_vendor_actor()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role::text = 'vendor'
  );
$function$;

CREATE OR REPLACE FUNCTION step119_vendor_security.owns_real_vendor(p_profile_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT step119_vendor_security.is_vendor_actor() AND EXISTS (
    SELECT 1 FROM public.vendor_profiles v
    WHERE v.id = p_profile_id AND v.owner_id = auth.uid()
      AND v.is_demo IS FALSE
  );
$function$;

CREATE OR REPLACE FUNCTION step119_vendor_security.owns_portfolio_object(p_name text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
BEGIN
  -- Validate before casting; malformed/foreign keys return false, not UUID errors.
  IF p_name IS NULL OR p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$' THEN
    RETURN false;
  END IF;
  RETURN step119_vendor_security.owns_real_vendor(pg_catalog.split_part(p_name, '/', 1)::uuid);
END;
$function$;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- CREATE TRIGGER creates the normal enabled binding; inspect it instead of
-- requiring ALTER TABLE authority on managed auth.users. No privilege escalation.
DO $signup_enabled$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_trigger
  WHERE tgrelid='auth.users'::regclass AND tgname='on_auth_user_created'
   AND NOT tgisinternal AND tgenabled='O') THEN
  RAISE EXCEPTION 'New signup trigger is not enabled; rollback and inspect';
 END IF;
END;
$signup_enabled$;

CREATE TRIGGER prevent_profile_role_change_trigger BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION prevent_profile_role_change();

ALTER TABLE profiles ENABLE TRIGGER "prevent_profile_role_change_trigger";

CREATE TRIGGER protect_vendor_trust_fields_trigger BEFORE UPDATE ON public.vendor_profiles FOR EACH ROW EXECUTE FUNCTION protect_vendor_trust_fields();

ALTER TABLE vendor_profiles ENABLE TRIGGER "protect_vendor_trust_fields_trigger";

CREATE TRIGGER protect_quote_fields_trigger BEFORE UPDATE ON public.quotes FOR EACH ROW EXECUTE FUNCTION protect_quote_fields();

ALTER TABLE quotes ENABLE TRIGGER "protect_quote_fields_trigger";

CREATE TRIGGER validate_quote_transition_trigger BEFORE UPDATE ON public.quotes FOR EACH ROW EXECUTE FUNCTION validate_quote_transition();

ALTER TABLE quotes ENABLE TRIGGER "validate_quote_transition_trigger";

CREATE TRIGGER protect_quote_payment_fields_trigger BEFORE UPDATE ON public.quote_payments FOR EACH ROW EXECUTE FUNCTION protect_quote_payment_fields();

ALTER TABLE quote_payments ENABLE TRIGGER "protect_quote_payment_fields_trigger";

CREATE TRIGGER protect_wedding_vendor_payment_trigger BEFORE UPDATE ON public.wedding_vendor_payments FOR EACH ROW EXECUTE FUNCTION protect_wedding_vendor_payment();

ALTER TABLE wedding_vendor_payments ENABLE TRIGGER "protect_wedding_vendor_payment_trigger";

CREATE POLICY "Wedding owners add chat" ON "public"."chat_messages" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((sender_id = ( SELECT auth.uid() AS uid)) AND (role = 'user'::text) AND (EXISTS ( SELECT 1
   FROM weddings w
  WHERE ((w.id = chat_messages.wedding_id) AND (w.owner_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "Wedding participants view chat" ON "public"."chat_messages" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((EXISTS ( SELECT 1
   FROM weddings w
  WHERE ((w.id = chat_messages.wedding_id) AND (w.owner_id = ( SELECT auth.uid() AS uid))))) OR (EXISTS ( SELECT 1
   FROM wedding_members wm
  WHERE ((wm.wedding_id = chat_messages.wedding_id) AND (wm.user_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "Manage own milestones" ON "public"."milestones" AS PERMISSIVE FOR ALL TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM weddings w
  WHERE ((w.id = milestones.wedding_id) AND (w.owner_id = ( SELECT auth.uid() AS uid)))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM weddings w
  WHERE ((w.id = milestones.wedding_id) AND (w.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Members view shared milestones" ON "public"."milestones" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM wedding_members wm
  WHERE ((wm.wedding_id = milestones.wedding_id) AND (wm.user_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Read own profile" ON "public"."profiles" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Update own profile" ON "public"."profiles" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((id = ( SELECT auth.uid() AS uid))) WITH CHECK ((id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Participants view quote payments" ON "public"."quote_payments" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM quotes q
  WHERE ((q.id = quote_payments.quote_id) AND ((q.requester_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
           FROM vendor_profiles vp
          WHERE ((vp.id = q.vendor_profile_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid))))))))));

CREATE POLICY "Vendors create quote payments" ON "public"."quote_payments" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((status = 'Pending'::text) AND (paid_date IS NULL) AND (EXISTS ( SELECT 1
   FROM (quotes q
     JOIN vendor_profiles vp ON ((vp.id = q.vendor_profile_id)))
  WHERE ((q.id = quote_payments.quote_id) AND (q.status = 'Accepted'::text) AND (vp.owner_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "Vendors update quote payments" ON "public"."quote_payments" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM (quotes q
     JOIN vendor_profiles vp ON ((vp.id = q.vendor_profile_id)))
  WHERE ((q.id = quote_payments.quote_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid)))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM (quotes q
     JOIN vendor_profiles vp ON ((vp.id = q.vendor_profile_id)))
  WHERE ((q.id = quote_payments.quote_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Participants view quotations" ON "public"."quotes" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((requester_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM vendor_profiles vp
  WHERE ((vp.id = quotes.vendor_profile_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "Vendors respond to quotations" ON "public"."quotes" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM vendor_profiles vp
  WHERE ((vp.id = quotes.vendor_profile_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid)))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM vendor_profiles vp
  WHERE ((vp.id = quotes.vendor_profile_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Wedding owners request quotations" ON "public"."quotes" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((requester_id = ( SELECT auth.uid() AS uid)) AND (status = 'Pending'::text) AND (price IS NULL) AND (service IS NULL) AND (EXISTS ( SELECT 1
   FROM weddings w
  WHERE ((w.id = quotes.wedding_id) AND (w.owner_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "Manage own task dependencies" ON "public"."task_dependencies" AS PERMISSIVE FOR ALL TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM weddings w
  WHERE ((w.id = task_dependencies.wedding_id) AND (w.owner_id = ( SELECT auth.uid() AS uid)))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM weddings w
  WHERE ((w.id = task_dependencies.wedding_id) AND (w.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Members view shared task dependencies" ON "public"."task_dependencies" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM wedding_members wm
  WHERE ((wm.wedding_id = task_dependencies.wedding_id) AND (wm.user_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Manage own tasks" ON "public"."tasks" AS PERMISSIVE FOR ALL TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM weddings w
  WHERE ((w.id = tasks.wedding_id) AND (w.owner_id = ( SELECT auth.uid() AS uid)))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM weddings w
  WHERE ((w.id = tasks.wedding_id) AND (w.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Members view shared tasks" ON "public"."tasks" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM wedding_members wm
  WHERE ((wm.wedding_id = tasks.wedding_id) AND (wm.user_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Vendors add calendar events" ON "public"."vendor_calendar_events" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM vendor_profiles vp
  WHERE ((vp.id = vendor_calendar_events.vendor_profile_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Vendors delete calendar events" ON "public"."vendor_calendar_events" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM vendor_profiles vp
  WHERE ((vp.id = vendor_calendar_events.vendor_profile_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Vendors update calendar events" ON "public"."vendor_calendar_events" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM vendor_profiles vp
  WHERE ((vp.id = vendor_calendar_events.vendor_profile_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid)))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM vendor_profiles vp
  WHERE ((vp.id = vendor_calendar_events.vendor_profile_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Vendors view own calendar" ON "public"."vendor_calendar_events" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM vendor_profiles vp
  WHERE ((vp.id = vendor_calendar_events.vendor_profile_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "step119_calendar_delete_cap" ON "public"."vendor_calendar_events" AS RESTRICTIVE FOR DELETE TO PUBLIC USING ((step119_vendor_security.owns_real_vendor(vendor_profile_id) AND (event_type = ANY (ARRAY['event'::text, 'blocked'::text]))));

CREATE POLICY "step119_calendar_insert_cap" ON "public"."vendor_calendar_events" AS RESTRICTIVE FOR INSERT TO PUBLIC WITH CHECK ((step119_vendor_security.owns_real_vendor(vendor_profile_id) AND (event_type = ANY (ARRAY['event'::text, 'blocked'::text]))));

CREATE POLICY "step119_calendar_select_cap" ON "public"."vendor_calendar_events" AS RESTRICTIVE FOR SELECT TO PUBLIC USING (step119_vendor_security.owns_real_vendor(vendor_profile_id));

CREATE POLICY "step119_calendar_update_cap" ON "public"."vendor_calendar_events" AS RESTRICTIVE FOR UPDATE TO PUBLIC USING ((step119_vendor_security.owns_real_vendor(vendor_profile_id) AND (event_type = ANY (ARRAY['event'::text, 'blocked'::text])))) WITH CHECK ((step119_vendor_security.owns_real_vendor(vendor_profile_id) AND (event_type = ANY (ARRAY['event'::text, 'blocked'::text]))));

CREATE POLICY "Public can view vendor portfolios" ON "public"."vendor_portfolio" AS PERMISSIVE FOR SELECT TO "anon","authenticated" USING (true);

CREATE POLICY "Vendors add portfolio images" ON "public"."vendor_portfolio" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM vendor_profiles vp
  WHERE ((vp.id = vendor_portfolio.vendor_profile_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Vendors delete portfolio images" ON "public"."vendor_portfolio" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM vendor_profiles vp
  WHERE ((vp.id = vendor_portfolio.vendor_profile_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Vendors update portfolio images" ON "public"."vendor_portfolio" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM vendor_profiles vp
  WHERE ((vp.id = vendor_portfolio.vendor_profile_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid)))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM vendor_profiles vp
  WHERE ((vp.id = vendor_portfolio.vendor_profile_id) AND (vp.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "step119_portfolio_delete_cap" ON "public"."vendor_portfolio" AS RESTRICTIVE FOR DELETE TO PUBLIC USING (step119_vendor_security.owns_real_vendor(vendor_profile_id));

CREATE POLICY "step119_portfolio_insert_cap" ON "public"."vendor_portfolio" AS RESTRICTIVE FOR INSERT TO PUBLIC WITH CHECK (step119_vendor_security.owns_real_vendor(vendor_profile_id));

CREATE POLICY "step119_portfolio_update_cap" ON "public"."vendor_portfolio" AS RESTRICTIVE FOR UPDATE TO PUBLIC USING (step119_vendor_security.owns_real_vendor(vendor_profile_id)) WITH CHECK (step119_vendor_security.owns_real_vendor(vendor_profile_id));

CREATE POLICY "Public can view vendor profiles" ON "public"."vendor_profiles" AS PERMISSIVE FOR SELECT TO "anon","authenticated" USING (true);

CREATE POLICY "Vendors create own profiles" ON "public"."vendor_profiles" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((owner_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'vendor'::text)))) AND (verified = false) AND (is_demo = false)));

CREATE POLICY "Vendors update own profiles" ON "public"."vendor_profiles" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "step119_profile_insert_cap" ON "public"."vendor_profiles" AS RESTRICTIVE FOR INSERT TO PUBLIC WITH CHECK (((owner_id = auth.uid()) AND (verified IS FALSE) AND (is_demo IS FALSE) AND step119_vendor_security.is_vendor_actor()));

CREATE POLICY "step119_profile_owner_read_cap" ON "public"."vendor_profiles" AS RESTRICTIVE FOR SELECT TO PUBLIC USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "step119_profile_update_cap" ON "public"."vendor_profiles" AS RESTRICTIVE FOR UPDATE TO PUBLIC USING (((owner_id = auth.uid()) AND (is_demo IS FALSE) AND step119_vendor_security.is_vendor_actor())) WITH CHECK (((owner_id = auth.uid()) AND (is_demo IS FALSE) AND step119_vendor_security.is_vendor_actor()));

CREATE POLICY "View wedding memberships" ON "public"."wedding_members" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((user_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM weddings w
  WHERE ((w.id = wedding_members.wedding_id) AND (w.owner_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "Wedding owners remove members" ON "public"."wedding_members" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM weddings w
  WHERE ((w.id = wedding_members.wedding_id) AND (w.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Members view shared vendor payments" ON "public"."wedding_vendor_payments" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM (wedding_vendors wv
     JOIN wedding_members wm ON ((wm.wedding_id = wv.wedding_id)))
  WHERE ((wv.id = wedding_vendor_payments.wedding_vendor_id) AND (wm.user_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Wedding owners manage vendor payments" ON "public"."wedding_vendor_payments" AS PERMISSIVE FOR ALL TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM (wedding_vendors wv
     JOIN weddings w ON ((w.id = wv.wedding_id)))
  WHERE ((wv.id = wedding_vendor_payments.wedding_vendor_id) AND (w.owner_id = ( SELECT auth.uid() AS uid)))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM (wedding_vendors wv
     JOIN weddings w ON ((w.id = wv.wedding_id)))
  WHERE ((wv.id = wedding_vendor_payments.wedding_vendor_id) AND (w.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Members view shared wedding vendors" ON "public"."wedding_vendors" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM wedding_members wm
  WHERE ((wm.wedding_id = wedding_vendors.wedding_id) AND (wm.user_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Wedding owners manage vendors" ON "public"."wedding_vendors" AS PERMISSIVE FOR ALL TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM weddings w
  WHERE ((w.id = wedding_vendors.wedding_id) AND (w.owner_id = ( SELECT auth.uid() AS uid)))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM weddings w
  WHERE ((w.id = wedding_vendors.wedding_id) AND (w.owner_id = ( SELECT auth.uid() AS uid))))));

CREATE POLICY "Create own weddings" ON "public"."weddings" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Delete own weddings" ON "public"."weddings" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Members view shared weddings" ON "public"."weddings" AS PERMISSIVE FOR SELECT TO "authenticated" USING (is_wedding_member(id));

CREATE POLICY "Read own weddings" ON "public"."weddings" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Update own weddings" ON "public"."weddings" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "step119_storage_delete_cap" ON "storage"."objects" AS RESTRICTIVE FOR DELETE TO PUBLIC USING (((bucket_id IS DISTINCT FROM 'vendor-portfolios'::text) OR step119_vendor_security.owns_portfolio_object(name)));

CREATE POLICY "step119_storage_insert_cap" ON "storage"."objects" AS RESTRICTIVE FOR INSERT TO PUBLIC WITH CHECK (((bucket_id IS DISTINCT FROM 'vendor-portfolios'::text) OR step119_vendor_security.owns_portfolio_object(name)));

CREATE POLICY "step119_storage_owner_delete" ON "storage"."objects" AS PERMISSIVE FOR DELETE TO "authenticated" USING (((bucket_id = 'vendor-portfolios'::text) AND step119_vendor_security.owns_portfolio_object(name)));

CREATE POLICY "step119_storage_owner_insert" ON "storage"."objects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((bucket_id = 'vendor-portfolios'::text) AND step119_vendor_security.owns_portfolio_object(name)));

CREATE POLICY "step119_storage_owner_select" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((bucket_id = 'vendor-portfolios'::text) AND step119_vendor_security.owns_portfolio_object(name)));

CREATE POLICY "step119_storage_owner_update" ON "storage"."objects" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((bucket_id = 'vendor-portfolios'::text) AND step119_vendor_security.owns_portfolio_object(name))) WITH CHECK (((bucket_id = 'vendor-portfolios'::text) AND step119_vendor_security.owns_portfolio_object(name)));

CREATE POLICY "step119_storage_select_cap" ON "storage"."objects" AS RESTRICTIVE FOR SELECT TO PUBLIC USING (((bucket_id IS DISTINCT FROM 'vendor-portfolios'::text) OR step119_vendor_security.owns_portfolio_object(name)));

CREATE POLICY "step119_storage_update_cap" ON "storage"."objects" AS RESTRICTIVE FOR UPDATE TO PUBLIC USING (((bucket_id IS DISTINCT FROM 'vendor-portfolios'::text) OR step119_vendor_security.owns_portfolio_object(name))) WITH CHECK (((bucket_id IS DISTINCT FROM 'vendor-portfolios'::text) OR step119_vendor_security.owns_portfolio_object(name)));

REVOKE ALL ON SCHEMA step119_vendor_security FROM PUBLIC,anon,authenticated,service_role;

GRANT CREATE,USAGE ON SCHEMA step119_vendor_security TO "postgres";

GRANT USAGE ON SCHEMA step119_vendor_security TO "anon";

GRANT USAGE ON SCHEMA step119_vendor_security TO "authenticated";

REVOKE ALL ON TABLE public."chat_messages" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."chat_messages" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."chat_messages" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."chat_messages" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."chat_messages" TO "service_role";

REVOKE ALL ON TABLE public."milestones" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."milestones" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."milestones" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."milestones" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."milestones" TO "service_role";

REVOKE ALL ON TABLE public."profiles" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."profiles" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."profiles" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."profiles" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."profiles" TO "service_role";

REVOKE ALL ON TABLE public."quote_payments" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."quote_payments" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."quote_payments" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."quote_payments" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."quote_payments" TO "service_role";

REVOKE ALL ON TABLE public."quotes" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."quotes" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."quotes" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."quotes" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."quotes" TO "service_role";

REVOKE ALL ON TABLE public."task_dependencies" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."task_dependencies" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."task_dependencies" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."task_dependencies" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."task_dependencies" TO "service_role";

REVOKE ALL ON TABLE public."tasks" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."tasks" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."tasks" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."tasks" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."tasks" TO "service_role";

REVOKE ALL ON TABLE public."vendor_calendar_events" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."vendor_calendar_events" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,UPDATE ON TABLE public."vendor_calendar_events" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,UPDATE ON TABLE public."vendor_calendar_events" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."vendor_calendar_events" TO "service_role";

REVOKE ALL ON TABLE public."vendor_portfolio" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."vendor_portfolio" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,UPDATE ON TABLE public."vendor_portfolio" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,UPDATE ON TABLE public."vendor_portfolio" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."vendor_portfolio" TO "service_role";

REVOKE ALL ON TABLE public."vendor_profiles" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."vendor_profiles" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,UPDATE ON TABLE public."vendor_profiles" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,UPDATE ON TABLE public."vendor_profiles" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."vendor_profiles" TO "service_role";

REVOKE ALL ON TABLE public."wedding_members" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."wedding_members" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."wedding_members" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."wedding_members" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."wedding_members" TO "service_role";

REVOKE ALL ON TABLE public."wedding_vendor_payments" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."wedding_vendor_payments" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."wedding_vendor_payments" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."wedding_vendor_payments" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."wedding_vendor_payments" TO "service_role";

REVOKE ALL ON TABLE public."wedding_vendors" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."wedding_vendors" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."wedding_vendors" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."wedding_vendors" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."wedding_vendors" TO "service_role";

REVOKE ALL ON TABLE public."weddings" FROM PUBLIC,anon,authenticated,service_role;

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."weddings" TO "postgres";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."weddings" TO "anon";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."weddings" TO "authenticated";

GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE public."weddings" TO "service_role";

REVOKE ALL ON FUNCTION public.create_wedding_with_plan(p_wedding jsonb, p_milestones jsonb, p_tasks jsonb) FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION public.create_wedding_with_plan(p_wedding jsonb, p_milestones jsonb, p_tasks jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION public.create_wedding_with_plan(p_wedding jsonb, p_milestones jsonb, p_tasks jsonb) TO "anon";

GRANT EXECUTE ON FUNCTION public.create_wedding_with_plan(p_wedding jsonb, p_milestones jsonb, p_tasks jsonb) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.create_wedding_with_plan(p_wedding jsonb, p_milestones jsonb, p_tasks jsonb) TO "service_role";

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION public.handle_new_user() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.handle_new_user() TO "postgres";

GRANT EXECUTE ON FUNCTION public.handle_new_user() TO "anon";

GRANT EXECUTE ON FUNCTION public.handle_new_user() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.handle_new_user() TO "service_role";

REVOKE ALL ON FUNCTION public.is_wedding_member(p_wedding_id uuid) FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION public.is_wedding_member(p_wedding_id uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION public.is_wedding_member(p_wedding_id uuid) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.is_wedding_member(p_wedding_id uuid) TO "service_role";

REVOKE ALL ON FUNCTION public.prevent_profile_role_change() FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION public.prevent_profile_role_change() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.prevent_profile_role_change() TO "postgres";

GRANT EXECUTE ON FUNCTION public.prevent_profile_role_change() TO "anon";

GRANT EXECUTE ON FUNCTION public.prevent_profile_role_change() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.prevent_profile_role_change() TO "service_role";

REVOKE ALL ON FUNCTION public.protect_quote_fields() FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION public.protect_quote_fields() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.protect_quote_fields() TO "postgres";

GRANT EXECUTE ON FUNCTION public.protect_quote_fields() TO "anon";

GRANT EXECUTE ON FUNCTION public.protect_quote_fields() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.protect_quote_fields() TO "service_role";

REVOKE ALL ON FUNCTION public.protect_quote_payment_fields() FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION public.protect_quote_payment_fields() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.protect_quote_payment_fields() TO "postgres";

GRANT EXECUTE ON FUNCTION public.protect_quote_payment_fields() TO "anon";

GRANT EXECUTE ON FUNCTION public.protect_quote_payment_fields() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.protect_quote_payment_fields() TO "service_role";

REVOKE ALL ON FUNCTION public.protect_vendor_trust_fields() FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION public.protect_vendor_trust_fields() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.protect_vendor_trust_fields() TO "postgres";

GRANT EXECUTE ON FUNCTION public.protect_vendor_trust_fields() TO "anon";

GRANT EXECUTE ON FUNCTION public.protect_vendor_trust_fields() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.protect_vendor_trust_fields() TO "service_role";

REVOKE ALL ON FUNCTION public.protect_wedding_vendor_payment() FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION public.protect_wedding_vendor_payment() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.protect_wedding_vendor_payment() TO "postgres";

GRANT EXECUTE ON FUNCTION public.protect_wedding_vendor_payment() TO "anon";

GRANT EXECUTE ON FUNCTION public.protect_wedding_vendor_payment() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.protect_wedding_vendor_payment() TO "service_role";

REVOKE ALL ON FUNCTION public.save_task_with_dependencies(p_task jsonb) FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION public.save_task_with_dependencies(p_task jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION public.save_task_with_dependencies(p_task jsonb) TO "anon";

GRANT EXECUTE ON FUNCTION public.save_task_with_dependencies(p_task jsonb) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.save_task_with_dependencies(p_task jsonb) TO "service_role";

REVOKE ALL ON FUNCTION public.step119_vendor_busy_dates(p_vendor_profile_id uuid, p_from date, p_to date) FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION public.step119_vendor_busy_dates(p_vendor_profile_id uuid, p_from date, p_to date) TO "postgres";

GRANT EXECUTE ON FUNCTION public.step119_vendor_busy_dates(p_vendor_profile_id uuid, p_from date, p_to date) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.step119_vendor_busy_dates(p_vendor_profile_id uuid, p_from date, p_to date) TO "service_role";

REVOKE ALL ON FUNCTION public.step119_vendor_catalog(p_limit integer, p_offset integer) FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION public.step119_vendor_catalog(p_limit integer, p_offset integer) TO "postgres";

GRANT EXECUTE ON FUNCTION public.step119_vendor_catalog(p_limit integer, p_offset integer) TO "authenticated";

GRANT EXECUTE ON FUNCTION public.step119_vendor_catalog(p_limit integer, p_offset integer) TO "service_role";

REVOKE ALL ON FUNCTION public.validate_quote_transition() FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION public.validate_quote_transition() TO PUBLIC;

GRANT EXECUTE ON FUNCTION public.validate_quote_transition() TO "postgres";

GRANT EXECUTE ON FUNCTION public.validate_quote_transition() TO "anon";

GRANT EXECUTE ON FUNCTION public.validate_quote_transition() TO "authenticated";

GRANT EXECUTE ON FUNCTION public.validate_quote_transition() TO "service_role";

REVOKE ALL ON FUNCTION step119_vendor_security.is_vendor_actor() FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION step119_vendor_security.is_vendor_actor() TO "postgres";

GRANT EXECUTE ON FUNCTION step119_vendor_security.is_vendor_actor() TO "anon";

GRANT EXECUTE ON FUNCTION step119_vendor_security.is_vendor_actor() TO "authenticated";

REVOKE ALL ON FUNCTION step119_vendor_security.owns_portfolio_object(p_name text) FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION step119_vendor_security.owns_portfolio_object(p_name text) TO "postgres";

GRANT EXECUTE ON FUNCTION step119_vendor_security.owns_portfolio_object(p_name text) TO "anon";

GRANT EXECUTE ON FUNCTION step119_vendor_security.owns_portfolio_object(p_name text) TO "authenticated";

REVOKE ALL ON FUNCTION step119_vendor_security.owns_real_vendor(p_profile_id uuid) FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION step119_vendor_security.owns_real_vendor(p_profile_id uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION step119_vendor_security.owns_real_vendor(p_profile_id uuid) TO "anon";

GRANT EXECUTE ON FUNCTION step119_vendor_security.owns_real_vendor(p_profile_id uuid) TO "authenticated";

-- No managed Storage table ACL reset and no source default privileges replay.
-- Source legacy TRUNCATE is deliberately reproduced, then removed by 004.
-- Revised staging order is defined in the installation runbook: approved config
-- and 005 before this file; fidelity verification -> separately approved 004 ->
-- separately approved empty bucket -> hardened verification/NEW target baseline.
COMMIT;
