-- STEP 120B: COMPLETE REVIEW PROPOSAL, NOT APPLIED. Not in an auto-run directory.
-- Requires manual postgres deployment AFTER product/security review and staging tests.
-- No client/service-role impersonation; auth.uid() always identifies the real actor.
-- Approved policy: Asia/Kolkata, expiry capped at START of event day.
-- Permission codes quotes/bookings/payments are independent, owner-issued/revocable.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

LOCK TABLE public.quotes, public.quote_payments, public.wedding_vendors,
  public.wedding_vendor_payments, public.vendor_calendar_events IN SHARE ROW EXCLUSIVE MODE;
DO $preflight$
DECLARE r record; reviewed_md5 text; actual_md5 text; exposed text[]; configured text;
BEGIN
  IF current_user <> 'postgres' OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname=current_user AND rolbypassrls) THEN
    RAISE EXCEPTION 'Reviewed postgres deployment required';
  END IF;


  -- Independent human review pins the collector's complete catalog, not just names.
  -- No default digest: missing/unreviewed metadata always aborts before any DDL.
  reviewed_md5:=current_setting('samanvay.step120_reviewed_catalog_md5',true);
  IF reviewed_md5 IS NULL OR reviewed_md5 !~ '^[0-9a-f]{32}$' THEN
    RAISE EXCEPTION 'Reviewed Step120 catalog baseline required; see staging plan'; END IF;
  WITH objects AS (
 SELECT c.oid,n.nspname,c.relname,c.relowner,c.relacl,c.relrowsecurity,c.relforcerowsecurity,c.relkind
 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('public','step119_vendor_security') OR (n.nspname='storage' AND c.relname IN ('objects','buckets'))
), snapshot AS (
 SELECT jsonb_build_object(
 'functions',coalesce((SELECT jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,'owner',pg_catalog.pg_get_userbyid(p.proowner),'acl',p.proacl::text,'definition',pg_catalog.pg_get_functiondef(p.oid),
 'anon_execute',pg_catalog.has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated_execute',pg_catalog.has_function_privilege('authenticated',p.oid,'EXECUTE')) ORDER BY n.nspname,p.proname,p.oid::regprocedure::text)
 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
 WHERE p.prokind IN ('f','p') AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname !~ '^pg_'),'[]'::jsonb),
 'policies',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.schemaname,p.tablename,p.policyname) FROM pg_catalog.pg_policies p
 WHERE p.schemaname IN ('public','step119_vendor_security') OR (p.schemaname='storage' AND p.tablename='objects')),'[]'::jsonb),
 'relations',coalesce((SELECT jsonb_agg(jsonb_build_object('schema',o.nspname,'name',o.relname,'owner',pg_catalog.pg_get_userbyid(o.relowner),'acl',o.relacl::text,'rls',o.relrowsecurity,'force_rls',o.relforcerowsecurity) ORDER BY o.nspname,o.relname) FROM objects o),'[]'::jsonb),
 'effective_table_grants',coalesce((SELECT jsonb_agg(jsonb_build_object('schema',o.nspname,'name',o.relname,'role',r.name,'privilege',p.name,'allowed',pg_catalog.has_table_privilege(r.name,o.oid,p.name)) ORDER BY o.nspname,o.relname,r.name,p.name)
 FROM objects o CROSS JOIN (VALUES('anon'),('authenticated')) r(name) CROSS JOIN (VALUES('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) p(name) WHERE o.relkind IN ('r','p','v','m','f')),'[]'::jsonb),
 'columns',coalesce((SELECT jsonb_agg(jsonb_build_object('schema',o.nspname,'table',o.relname,'column',a.attname,'type',pg_catalog.format_type(a.atttypid,a.atttypmod),'not_null',a.attnotnull,'acl',a.attacl::text,
 'anon_select',pg_catalog.has_column_privilege('anon',o.oid,a.attnum,'SELECT'),'auth_select',pg_catalog.has_column_privilege('authenticated',o.oid,a.attnum,'SELECT'),
 'anon_insert',pg_catalog.has_column_privilege('anon',o.oid,a.attnum,'INSERT'),'auth_insert',pg_catalog.has_column_privilege('authenticated',o.oid,a.attnum,'INSERT'),
 'anon_update',pg_catalog.has_column_privilege('anon',o.oid,a.attnum,'UPDATE'),'auth_update',pg_catalog.has_column_privilege('authenticated',o.oid,a.attnum,'UPDATE')) ORDER BY o.nspname,o.relname,a.attnum)
 FROM objects o JOIN pg_catalog.pg_attribute a ON a.attrelid=o.oid WHERE a.attnum>0 AND NOT a.attisdropped AND o.relkind IN ('r','p','v','m','f')),'[]'::jsonb),
 'indexes',coalesce((SELECT jsonb_agg(jsonb_build_object('table',i.indrelid::regclass::text,'index',i.indexrelid::regclass::text,'definition',pg_catalog.pg_get_indexdef(i.indexrelid),'valid',i.indisvalid,'ready',i.indisready,'unique',i.indisunique) ORDER BY i.indexrelid::regclass::text) FROM pg_catalog.pg_index i JOIN objects o ON o.oid=i.indrelid),'[]'::jsonb),
 'constraints',coalesce((SELECT jsonb_agg(jsonb_build_object('table',c.conrelid::regclass::text,'name',c.conname,'definition',pg_catalog.pg_get_constraintdef(c.oid),'validated',c.convalidated) ORDER BY c.conrelid::regclass::text,c.conname) FROM pg_catalog.pg_constraint c JOIN objects o ON o.oid=c.conrelid),'[]'::jsonb),
 'triggers',coalesce((SELECT jsonb_agg(jsonb_build_object('table',t.tgrelid::regclass::text,'name',t.tgname,'enabled',t.tgenabled,'definition',pg_catalog.pg_get_triggerdef(t.oid)) ORDER BY t.tgrelid::regclass::text,t.tgname) FROM pg_catalog.pg_trigger t JOIN objects o ON o.oid=t.tgrelid WHERE NOT t.tgisinternal),'[]'::jsonb),
 'schemas',coalesce((SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_catalog.pg_get_userbyid(n.nspowner),'acl',n.nspacl::text,'anon_create',pg_catalog.has_schema_privilege('anon',n.oid,'CREATE'),'auth_create',pg_catalog.has_schema_privilege('authenticated',n.oid,'CREATE')) ORDER BY n.nspname) FROM pg_catalog.pg_namespace n WHERE n.nspname IN ('public','step119_vendor_security','auth','storage')),'[]'::jsonb),
 'roles',coalesce((SELECT jsonb_agg(jsonb_build_object('name',r.rolname,'super',r.rolsuper,'bypass',r.rolbypassrls,'inherit',r.rolinherit,'create_role',r.rolcreaterole,'create_db',r.rolcreatedb) ORDER BY r.rolname) FROM pg_catalog.pg_roles r WHERE r.rolname IN ('postgres','anon','authenticated','authenticator','service_role')),'[]'::jsonb),
 'memberships',coalesce((SELECT jsonb_agg(jsonb_build_object('role',m.roleid::regrole::text,'member',m.member::regrole::text,'admin',m.admin_option) ORDER BY m.roleid::regrole::text,m.member::regrole::text) FROM pg_catalog.pg_auth_members m),'[]'::jsonb),
 'default_acl',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.defaclrole,d.defaclnamespace,d.defaclobjtype) FROM pg_catalog.pg_default_acl d),'[]'::jsonb),
 'role_settings',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.setdatabase,s.setrole) FROM pg_catalog.pg_db_role_setting s WHERE s.setrole IN (0,'authenticator'::regrole::oid)),'[]'::jsonb),
 'bucket',(SELECT jsonb_build_object('id',b.id,'public',b.public,'file_size_limit',b.file_size_limit,'allowed_mime_types',b.allowed_mime_types) FROM storage.buckets b WHERE b.id='vendor-portfolios')
 ) AS evidence
)
  SELECT md5(evidence::text) INTO actual_md5 FROM snapshot;
  IF actual_md5 IS DISTINCT FROM reviewed_md5 THEN
    RAISE EXCEPTION 'Reviewed catalog drift: policies/functions/grants/indexes/triggers changed'; END IF;
  -- SQL Editor cannot prove an external PostgREST runtime configuration. Require an
  -- explicit deployment-operator attestation AND check any visible DB setting.
  exposed:=string_to_array(regexp_replace(coalesce(current_setting('samanvay.step120_reviewed_exposed_schemas',true),''),'\s','','g'),',');
  IF current_setting('samanvay.step120_gateway_reviewed',true) IS DISTINCT FROM 'yes'
     OR cardinality(exposed)=0 OR NOT ('public'=ANY(exposed))
     OR (exposed<@ARRAY['public','graphql_public']::text[]) IS NOT TRUE THEN
    RAISE EXCEPTION 'Review actual gateway exposed schemas; private/auth/storage schemas forbidden'; END IF;
  configured:=nullif(current_setting('pgrst.db_schemas',true),'');
  IF configured IS NOT NULL AND string_to_array(regexp_replace(configured,'\s','','g'),',') IS DISTINCT FROM exposed THEN
    RAISE EXCEPTION 'Gateway schema configuration differs from reviewed attestation'; END IF;
  IF pg_catalog.has_schema_privilege('anon','public','CREATE') OR pg_catalog.has_schema_privilege('authenticated','public','CREATE')
     OR EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname IN ('anon','authenticated') AND (rolsuper OR rolbypassrls OR rolcreaterole)) THEN
    RAISE EXCEPTION 'Untrusted application role privileges exceed reviewed boundary'; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_index i JOIN pg_catalog.pg_class c ON c.oid=i.indexrelid
    WHERE c.relnamespace='public'::regnamespace AND c.relname='step119_vendor_profiles_one_real_owner'
      AND i.indrelid='public.vendor_profiles'::regclass AND i.indisunique AND i.indisvalid AND i.indisready
      AND i.indnkeyatts=1 AND i.indnatts=1 AND i.indexprs IS NULL
      AND i.indkey[0]=(SELECT attnum FROM pg_catalog.pg_attribute WHERE attrelid=i.indrelid AND attname='owner_id' AND NOT attisdropped)
      AND lower(regexp_replace(pg_catalog.pg_get_expr(i.indpred,i.indrelid),'[()\s]','','g'))='owner_idisnotnullandis_demoisfalse') THEN
    RAISE EXCEPTION 'Step119 owner uniqueness definition/validity drifted'; END IF;
  IF NOT EXISTS(SELECT 1 FROM storage.buckets WHERE id='vendor-portfolios' AND public IS TRUE
     AND file_size_limit=5242880 AND (SELECT array_agg(x ORDER BY x) FROM unnest(allowed_mime_types) x)=ARRAY['image/jpeg','image/png','image/webp']::text[]) THEN
    RAISE EXCEPTION 'Vendor bucket configuration drifted'; END IF;
  IF EXISTS (SELECT 1 FROM public.quotes) OR EXISTS (SELECT 1 FROM public.quote_payments)
     OR EXISTS (SELECT 1 FROM public.wedding_vendors) OR EXISTS (SELECT 1 FROM public.wedding_vendor_payments) THEN
    RAISE EXCEPTION 'Commerce tables are no longer empty: stop for reviewed backfill; no rows changed';
  END IF;
  IF EXISTS (SELECT 1 FROM public.vendor_calendar_events WHERE event_type='booking') THEN
    RAISE EXCEPTION 'Existing booking calendar rows need explicit reviewed mapping; no records removed';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname='step120_private')
     OR EXISTS (SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname LIKE 'step120_%')
     OR EXISTS (SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('wedding_commerce_grants','quote_revisions','bookings','booking_cancellations','booking_payment_entries','booking_payment_allocations','booking_payment_events','commerce_events')) THEN
    RAISE EXCEPTION 'Step120 object collision: inspect rather than replace/reapply';
  END IF;
  FOR r IN SELECT * FROM (VALUES
    ('quotes','price'),('quote_payments','amount'),('wedding_vendors','quoted_amount'),
    ('wedding_vendors','agreed_amount'),('wedding_vendor_payments','amount')) v(t,c)
  LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a WHERE a.attrelid=('public.'||r.t)::regclass AND a.attname=r.c AND NOT a.attisdropped AND pg_catalog.format_type(a.atttypid,a.atttypmod)='numeric(14,2)') THEN
      RAISE EXCEPTION 'Money schema drift on %.%',r.t,r.c;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_class c WHERE c.oid IN (
    'public.profiles'::regclass,'public.weddings'::regclass,'public.quotes'::regclass,
    'public.quote_payments'::regclass,'public.wedding_vendors'::regclass,
    'public.wedding_vendor_payments'::regclass,'public.vendor_profiles'::regclass,
    'public.vendor_calendar_events'::regclass) AND (NOT c.relrowsecurity OR pg_catalog.pg_get_userbyid(c.relowner)<>'postgres')) THEN
    RAISE EXCEPTION 'Reviewed ownership/RLS prerequisite changed';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_attribute WHERE attrelid='public.vendor_calendar_events'::regclass AND attname='event_date' AND atttypid='date'::regtype AND NOT attisdropped) THEN
    RAISE EXCEPTION 'Expected date-only vendor calendar';
  END IF;
  FOR r IN SELECT * FROM (VALUES
    ('quotes','protect_quote_fields_trigger','protect_quote_fields'),
    ('quotes','validate_quote_transition_trigger','validate_quote_transition'),
    ('quote_payments','protect_quote_payment_fields_trigger','protect_quote_payment_fields'),
    ('wedding_vendor_payments','protect_wedding_vendor_payment_trigger','protect_wedding_vendor_payment'),
    ('vendor_profiles','protect_vendor_trust_fields_trigger','protect_vendor_trust_fields'),
    ('profiles','prevent_profile_role_change_trigger','prevent_profile_role_change')) v(t,trg,fn)
  LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_trigger t JOIN pg_catalog.pg_proc p ON p.oid=t.tgfoid
      WHERE t.tgrelid=('public.'||r.t)::regclass AND t.tgname=r.trg AND p.proname=r.fn
      AND p.pronamespace='public'::regnamespace AND p.proowner='postgres'::regrole
      AND NOT p.prosecdef AND p.pronargs=0 AND t.tgtype=19 AND t.tgenabled IN ('O','A')) THEN
      RAISE EXCEPTION 'Expected enabled invoker BEFORE UPDATE guard missing: %',r.trg;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_trigger WHERE NOT tgisinternal
      AND tgrelid IN ('public.quotes'::regclass,'public.quote_payments'::regclass,
        'public.wedding_vendors'::regclass,'public.wedding_vendor_payments'::regclass,
        'public.vendor_calendar_events'::regclass)
      AND tgname NOT IN ('protect_quote_fields_trigger','validate_quote_transition_trigger',
        'protect_quote_payment_fields_trigger','protect_wedding_vendor_payment_trigger')) THEN
    RAISE EXCEPTION 'Unexpected commerce/calendar trigger: inspect compatibility before applying';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_indexes WHERE schemaname='public' AND indexname='step119_vendor_profiles_one_real_owner')
    OR (SELECT count(*) FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename='vendor_calendar_events' AND policyname LIKE 'step119_calendar_%')<>4 THEN
    RAISE EXCEPTION 'Step119 prerequisites drifted';
  END IF;
END;
$preflight$;

CREATE SCHEMA step120_private;
REVOKE ALL ON SCHEMA step120_private FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA step120_private TO authenticated;
-- Do NOT add this schema to PostgREST exposed schemas.
CREATE TABLE step120_private.requests (
 actor_id uuid NOT NULL REFERENCES public.profiles(id), key uuid NOT NULL,
 action text NOT NULL, payload jsonb NOT NULL, receipt jsonb,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY(actor_id,key)
);
ALTER TABLE step120_private.requests ENABLE ROW LEVEL SECURITY;
-- Preserve the exact pre-deployment guard/ACL evidence for an administrator's
-- reviewed early rollback. This is metadata only, not an automatic down migration.
CREATE TABLE step120_private.deployment_snapshot (
 kind text NOT NULL, object_name text NOT NULL, definition text NOT NULL,
 PRIMARY KEY(kind,object_name)
);
ALTER TABLE step120_private.deployment_snapshot ENABLE ROW LEVEL SECURITY;
INSERT INTO step120_private.deployment_snapshot
 SELECT 'function',p.oid::regprocedure::text,pg_catalog.pg_get_functiondef(p.oid)
 FROM pg_catalog.pg_proc p WHERE p.oid IN ('public.protect_quote_fields()'::regprocedure,
 'public.validate_quote_transition()'::regprocedure,'public.protect_quote_payment_fields()'::regprocedure);
INSERT INTO step120_private.deployment_snapshot
 SELECT 'table_acl',c.oid::regclass::text,coalesce(c.relacl,pg_catalog.acldefault('r',c.relowner))::text
 FROM pg_catalog.pg_class c WHERE c.oid IN ('public.quotes'::regclass,'public.quote_payments'::regclass,'public.wedding_vendors'::regclass,'public.wedding_vendor_payments'::regclass);
INSERT INTO step120_private.deployment_snapshot
 SELECT 'constraint','quotes_status_check',pg_catalog.pg_get_constraintdef(oid)
 FROM pg_catalog.pg_constraint WHERE conrelid='public.quotes'::regclass AND conname='quotes_status_check';

CREATE TABLE public.wedding_commerce_grants (
 wedding_id uuid NOT NULL REFERENCES public.weddings(id) ON DELETE CASCADE,
 planner_id uuid NOT NULL REFERENCES public.profiles(id),
 permissions text[] NOT NULL CHECK (cardinality(permissions)>0 AND permissions <@ ARRAY['quotes','bookings','payments']::text[]),
 granted_by uuid NOT NULL REFERENCES public.profiles(id), granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 expires_at timestamptz, revoked_at timestamptz,
 PRIMARY KEY(wedding_id,planner_id)
);
CREATE INDEX step120_grants_planner ON public.wedding_commerce_grants(planner_id,wedding_id);
ALTER TABLE public.quotes
 ADD COLUMN buyer_owner_id uuid NOT NULL REFERENCES public.profiles(id),
 ADD COLUMN vendor_owner_id uuid NOT NULL REFERENCES public.profiles(id),
 ADD COLUMN estimated_budget numeric(14,2) CHECK(estimated_budget>=0),
 ADD COLUMN optional_notes text NOT NULL DEFAULT '',
 ADD COLUMN event_key text GENERATED ALWAYS AS (lower(regexp_replace(btrim(coalesce(ceremony,'')),'\s+',' ','g'))) STORED,
 ADD COLUMN version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 ADD COLUMN active_revision_id uuid,
 ADD COLUMN closed_by uuid REFERENCES public.profiles(id), ADD COLUMN closure_reason text,
 ADD CONSTRAINT step120_quotes_party_key UNIQUE(id,wedding_id,vendor_profile_id);
ALTER TABLE public.quotes DROP CONSTRAINT quotes_status_check;
ALTER TABLE public.quotes ADD CONSTRAINT quotes_status_check CHECK(status IN ('Pending','Sent','Accepted','Rejected','Withdrawn','Expired'));
CREATE UNIQUE INDEX step120_open_request ON public.quotes(wedding_id,vendor_profile_id,event_date,event_key) WHERE status IN ('Pending','Sent');
CREATE TABLE public.quote_revisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid NOT NULL REFERENCES public.quotes(id),
 revision_no bigint NOT NULL CHECK(revision_no>0), price numeric(14,2) NOT NULL CHECK(price>0),
 currency text NOT NULL DEFAULT 'INR' CHECK(currency='INR'), description text NOT NULL CHECK(length(btrim(description)) BETWEEN 1 AND 20000),
 terms text NOT NULL CHECK(length(btrim(terms)) BETWEEN 1 AND 20000), issued_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
 issued_by uuid NOT NULL REFERENCES public.profiles(id), CHECK(expires_at>issued_at),
 UNIQUE(quote_id,revision_no), UNIQUE(id,quote_id)
);
ALTER TABLE public.quotes ADD CONSTRAINT step120_current_revision_fk FOREIGN KEY(active_revision_id,id) REFERENCES public.quote_revisions(id,quote_id);
ALTER TABLE public.quote_payments ADD COLUMN revision_id uuid NOT NULL,
 ADD CONSTRAINT step120_schedule_revision_fk FOREIGN KEY(revision_id,quote_id) REFERENCES public.quote_revisions(id,quote_id),
 ADD CONSTRAINT step120_schedule_id_revision UNIQUE(id,revision_id);
CREATE INDEX step120_schedule_revision ON public.quote_payments(revision_id);
CREATE TABLE public.bookings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid NOT NULL UNIQUE,
 revision_id uuid NOT NULL, wedding_id uuid NOT NULL, vendor_profile_id uuid NOT NULL,
 buyer_owner_id uuid NOT NULL REFERENCES public.profiles(id), vendor_owner_id uuid NOT NULL REFERENCES public.profiles(id),
 event_date date NOT NULL, agreed_amount numeric(14,2) NOT NULL CHECK(agreed_amount>0),
 currency text NOT NULL CHECK(currency='INR'),
 status text NOT NULL DEFAULT 'Confirmed' CHECK(status IN ('Confirmed','CancellationRequested','Cancelled','Completed')),
 version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 settlement_total numeric(14,2) CHECK(settlement_total>=0 AND settlement_total<=agreed_amount),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(), updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(quote_id,wedding_id,vendor_profile_id) REFERENCES public.quotes(id,wedding_id,vendor_profile_id),
 FOREIGN KEY(revision_id,quote_id) REFERENCES public.quote_revisions(id,quote_id),
 UNIQUE(id,vendor_profile_id,event_date)
);
CREATE UNIQUE INDEX step120_active_capacity ON public.bookings(vendor_profile_id,event_date) WHERE status IN ('Confirmed','CancellationRequested','Completed');
CREATE INDEX step120_bookings_wedding ON public.bookings(wedding_id,id);
CREATE INDEX step120_bookings_vendor ON public.bookings(vendor_profile_id,id);
ALTER TABLE public.vendor_calendar_events ADD COLUMN booking_id uuid UNIQUE,
 ADD CONSTRAINT step120_calendar_booking_fk FOREIGN KEY(booking_id,vendor_profile_id,event_date) REFERENCES public.bookings(id,vendor_profile_id,event_date),
 ADD CONSTRAINT step120_calendar_origin CHECK ((event_type='booking')=(booking_id IS NOT NULL));
ALTER TABLE public.wedding_vendors ADD COLUMN booking_id uuid UNIQUE REFERENCES public.bookings(id);
CREATE TABLE public.booking_cancellations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), booking_id uuid NOT NULL REFERENCES public.bookings(id),
 kind text NOT NULL CHECK(kind IN ('cancellation','settlement')),
 requester_id uuid NOT NULL REFERENCES public.profiles(id), requester_side text NOT NULL CHECK(requester_side IN ('buyer','vendor')),
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 4000),
 proposed_settlement numeric(14,2) CHECK(proposed_settlement>=0),
 status text NOT NULL DEFAULT 'Requested' CHECK(status IN ('Requested','Approved','Declined','Withdrawn')),
 requested_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 decided_by uuid REFERENCES public.profiles(id), decision_reason text,
 decided_at timestamptz,
 CHECK((status='Requested' AND decided_by IS NULL AND decided_at IS NULL) OR (status<>'Requested' AND decided_by IS NOT NULL AND decided_at IS NOT NULL))
);
CREATE UNIQUE INDEX step120_one_cancellation ON public.booking_cancellations(booking_id) WHERE status='Requested';
CREATE TABLE public.booking_payment_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), booking_id uuid NOT NULL REFERENCES public.bookings(id),
 kind text NOT NULL CHECK(kind IN ('payment','refund','correction')),
 amount numeric(14,2) NOT NULL CHECK(amount>0), direction smallint NOT NULL CHECK(direction IN (-1,1)),
 currency text NOT NULL DEFAULT 'INR' CHECK(currency='INR'), occurred_on date NOT NULL,
 installment_id uuid REFERENCES public.quote_payments(id),
 is_advance boolean NOT NULL DEFAULT false,
 reference text CHECK(length(reference)<=200), notes text NOT NULL DEFAULT '' CHECK(length(notes)<=4000),
 corrects_entry_id uuid, supersedes_entry_id uuid UNIQUE, reference_root_id uuid NOT NULL,
 reporter_id uuid NOT NULL REFERENCES public.profiles(id), reporter_side text NOT NULL CHECK(reporter_side IN ('buyer','vendor')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(id,booking_id),
 FOREIGN KEY(supersedes_entry_id,booking_id) REFERENCES public.booking_payment_entries(id,booking_id),
 FOREIGN KEY(reference_root_id,booking_id) REFERENCES public.booking_payment_entries(id,booking_id),
 CHECK ((supersedes_entry_id IS NULL AND reference_root_id=id) OR
        (supersedes_entry_id IS NOT NULL AND supersedes_entry_id<>id AND reference_root_id<>id AND kind IN ('payment','refund'))),
 FOREIGN KEY(corrects_entry_id,booking_id) REFERENCES public.booking_payment_entries(id,booking_id),
 CHECK ((kind='payment' AND direction=1 AND corrects_entry_id IS NULL) OR
        (kind='refund' AND direction=-1 AND corrects_entry_id IS NULL) OR
        (kind='correction' AND corrects_entry_id IS NOT NULL AND length(btrim(notes))>0))
);
CREATE INDEX step120_entries_booking ON public.booking_payment_entries(booking_id,id);
CREATE UNIQUE INDEX step120_receipt_reference ON public.booking_payment_entries(booking_id,kind,lower(btrim(reference))) WHERE supersedes_entry_id IS NULL AND nullif(btrim(reference),'') IS NOT NULL AND kind<>'correction';
ALTER TABLE public.bookings ADD CONSTRAINT step120_booking_id_revision UNIQUE(id,revision_id);
CREATE TABLE public.booking_payment_allocations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), entry_id uuid NOT NULL, booking_id uuid NOT NULL,
 revision_id uuid NOT NULL, installment_id uuid NOT NULL, amount numeric(14,2) NOT NULL CHECK(amount>0),
 FOREIGN KEY(entry_id,booking_id) REFERENCES public.booking_payment_entries(id,booking_id),
 FOREIGN KEY(booking_id,revision_id) REFERENCES public.bookings(id,revision_id),
 FOREIGN KEY(installment_id,revision_id) REFERENCES public.quote_payments(id,revision_id),
 UNIQUE(entry_id,installment_id)
);
CREATE INDEX step120_allocations_schedule ON public.booking_payment_allocations(installment_id,entry_id);
CREATE TABLE public.booking_payment_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 entry_id uuid NOT NULL REFERENCES public.booking_payment_entries(id),
 event text NOT NULL CHECK(event IN ('Acknowledged','Disputed','Withdrawn')),
 actor_id uuid NOT NULL REFERENCES public.profiles(id), reason text NOT NULL DEFAULT '' CHECK(length(reason)<=4000),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX step120_payment_history ON public.booking_payment_events(entry_id,id DESC);
CREATE TABLE public.commerce_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 wedding_id uuid NOT NULL REFERENCES public.weddings(id), vendor_profile_id uuid REFERENCES public.vendor_profiles(id),
 scope text NOT NULL CHECK(scope IN ('quotes','bookings','payments','access')),
 actor_id uuid NOT NULL REFERENCES public.profiles(id), action text NOT NULL,
 entity_id uuid NOT NULL, detail jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX step120_audit_wedding ON public.commerce_events(wedding_id,id DESC);
CREATE INDEX step120_audit_vendor ON public.commerce_events(vendor_profile_id,id DESC);

-- Read helpers have fixed caller identity, not caller-selected arbitrary user IDs.
-- VOLATILE read helpers obtain fresh snapshots after preceding writes/lock waits;
-- they perform SELECT only. Do not cache authorization or ledger totals in STABLE
-- helpers called from these mutating transactions.
CREATE FUNCTION step120_private.has_scope(p_wedding uuid,p_scope text) RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $f$
 SELECT auth.uid() IS NOT NULL AND EXISTS (
 SELECT 1 FROM public.weddings w JOIN public.profiles p ON p.id=auth.uid()
 WHERE w.id=p_wedding AND p.role IN ('couple','planner') AND
 (w.owner_id=auth.uid() OR (p.role='planner' AND EXISTS (
   SELECT 1 FROM public.wedding_commerce_grants g WHERE g.wedding_id=w.id AND g.planner_id=auth.uid()
   AND g.granted_by=w.owner_id AND g.revoked_at IS NULL AND (g.expires_at IS NULL OR g.expires_at>clock_timestamp()) AND p_scope=ANY(g.permissions)))))
$f$;
CREATE FUNCTION step120_private.owns_vendor(p_vendor uuid) RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM public.vendor_profiles v JOIN public.profiles p ON p.id=v.owner_id
 WHERE v.id=p_vendor AND v.owner_id=auth.uid() AND p.role='vendor' AND NOT v.is_demo)
$f$;
CREATE FUNCTION step120_private.quote_side(p_quote uuid,p_scope text) RETURNS text
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $f$
 SELECT CASE WHEN q.vendor_owner_id=auth.uid() AND step120_private.owns_vendor(q.vendor_profile_id) THEN 'vendor'
 WHEN w.owner_id=q.buyer_owner_id AND step120_private.has_scope(q.wedding_id,p_scope) THEN 'buyer' END
 FROM public.quotes q JOIN public.weddings w ON w.id=q.wedding_id WHERE q.id=p_quote
$f$;
CREATE FUNCTION step120_private.booking_side(p_booking uuid,p_scope text) RETURNS text
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $f$
 SELECT CASE WHEN b.vendor_owner_id=auth.uid() AND step120_private.owns_vendor(b.vendor_profile_id) THEN 'vendor'
 WHEN w.owner_id=b.buyer_owner_id AND step120_private.has_scope(b.wedding_id,p_scope) THEN 'buyer' END
 FROM public.bookings b JOIN public.weddings w ON w.id=b.wedding_id WHERE b.id=p_booking
$f$;
CREATE FUNCTION step120_private.read_quote(p_id uuid) RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $f$
 SELECT coalesce(step120_private.quote_side(p_id,'quotes') IS NOT NULL OR step120_private.quote_side(p_id,'bookings') IS NOT NULL OR step120_private.quote_side(p_id,'payments') IS NOT NULL,false)
$f$;
CREATE FUNCTION step120_private.read_booking(p_id uuid) RETURNS boolean
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $f$
 SELECT coalesce(step120_private.booking_side(p_id,'bookings') IS NOT NULL OR step120_private.booking_side(p_id,'payments') IS NOT NULL,false)
$f$;
CREATE FUNCTION step120_private.entry_state(p_id uuid) RETURNS text
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $f$
 SELECT coalesce((SELECT e.event FROM public.booking_payment_events e WHERE e.entry_id=p_id ORDER BY e.id DESC LIMIT 1),'Reported')
$f$;
CREATE FUNCTION step120_private.money(p_value text,p_zero boolean DEFAULT false) RETURNS numeric
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $f$
DECLARE n numeric;
BEGIN
 IF p_value IS NULL OR p_value !~ '^[0-9]{1,12}([.][0-9]{1,2})?$' THEN RAISE EXCEPTION 'invalid_amount' USING ERRCODE='22023'; END IF;
 n:=p_value::numeric;
 IF n<0 OR (n=0 AND NOT p_zero) THEN RAISE EXCEPTION 'invalid_amount' USING ERRCODE='22023'; END IF;
 RETURN n;
END; $f$;
CREATE FUNCTION step120_private.keys(p_data jsonb,p_allowed text[]) RETURNS void
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $f$
BEGIN
 IF jsonb_typeof(p_data)<>'object' OR length(p_data::text)>64000 OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_data) k WHERE NOT k=ANY(p_allowed)) THEN
   RAISE EXCEPTION 'invalid_payload' USING ERRCODE='22023'; END IF;
END; $f$;
-- Required decisions cannot reach a CASE fallback through SQL three-valued logic.
CREATE FUNCTION step120_private.decision(p_data jsonb,p_allowed text[]) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $f$
DECLARE value text;
BEGIN
 IF jsonb_typeof(p_data->'decision') IS DISTINCT FROM 'string' THEN
  RAISE EXCEPTION 'decision_required' USING ERRCODE='22023'; END IF;
 value:=p_data->>'decision';
 IF value IS NULL OR (value=ANY(p_allowed)) IS NOT TRUE THEN
  RAISE EXCEPTION 'invalid_decision' USING ERRCODE='22023'; END IF;
 RETURN value;
END; $f$;
CREATE FUNCTION step120_private.begin_action(p_action text,p_key uuid,p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE r step120_private.requests%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR p_key IS NULL THEN RAISE EXCEPTION 'authentication_required' USING ERRCODE='42501'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('120:idem:'||auth.uid()::text||':'||p_key::text,120));
 SELECT * INTO r FROM step120_private.requests WHERE actor_id=auth.uid() AND key=p_key;
 IF FOUND THEN
  IF r.action<>p_action OR r.payload IS DISTINCT FROM p_payload THEN RAISE EXCEPTION 'idempotency_payload_mismatch' USING ERRCODE='22023'; END IF;
  IF r.receipt IS NULL THEN RAISE EXCEPTION 'incomplete_idempotency_record'; END IF;
  RETURN r.receipt;
 END IF;
 INSERT INTO step120_private.requests(actor_id,key,action,payload) VALUES(auth.uid(),p_key,p_action,p_payload);
 RETURN NULL;
END; $f$;
CREATE FUNCTION step120_private.finish_action(p_key uuid,p_receipt jsonb) RETURNS jsonb
LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
 IF jsonb_typeof(p_receipt) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'invalid_receipt'; END IF;
 PERFORM step120_private.keys(p_receipt,ARRAY['action','wedding_id','planner_id','quote_id','booking_id','entry_id','requires_payments','version','already_accepted']);
 UPDATE step120_private.requests SET receipt=p_receipt WHERE actor_id=auth.uid() AND key=p_key AND receipt IS NULL AND action=p_receipt->>'action';
 IF NOT FOUND THEN RAISE EXCEPTION 'receipt_already_completed_or_mismatched'; END IF;
 RETURN p_receipt;
END; $f$;
CREATE FUNCTION step120_private.receipt_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'immutable_operation_receipt'; END IF;
 IF OLD.receipt IS NOT NULL OR (to_jsonb(NEW)-'receipt') IS DISTINCT FROM (to_jsonb(OLD)-'receipt') THEN
   RAISE EXCEPTION 'immutable_operation_receipt'; END IF;
 RETURN NEW;
END; $f$;
CREATE TRIGGER step120_receipt_immutable BEFORE UPDATE OR DELETE ON step120_private.requests
 FOR EACH ROW EXECUTE FUNCTION step120_private.receipt_guard();
CREATE FUNCTION step120_private.audit(p_wedding uuid,p_vendor uuid,p_scope text,p_action text,p_entity uuid,p_detail jsonb DEFAULT '{}') RETURNS void
LANGUAGE sql SET search_path='' AS $f$
 INSERT INTO public.commerce_events(wedding_id,vendor_profile_id,scope,actor_id,action,entity_id,detail)
 VALUES(p_wedding,p_vendor,p_scope,auth.uid(),p_action,p_entity,p_detail)
$f$;

-- Privileged operations run as the reviewed postgres function owner. This is an
-- execution-role boundary, NEVER a mutable GUC, JWT user_metadata or input flag.
CREATE FUNCTION step120_private.writer_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
 IF current_user<>'postgres' THEN RAISE EXCEPTION 'approved_commerce_workflow_required' USING ERRCODE='42501'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END; $f$;
CREATE FUNCTION step120_private.append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN RAISE EXCEPTION 'immutable_history' USING ERRCODE='42501'; END; $f$;
CREATE OR REPLACE FUNCTION public.protect_quote_fields() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
 IF current_user<>'postgres' THEN RAISE EXCEPTION 'approved_commerce_workflow_required' USING ERRCODE='42501'; END IF;
 -- Stored generated event_key is recomputed after BEFORE triggers. Its source
 -- ceremony remains immutable; exclude only the generated value from comparison.
 IF (to_jsonb(NEW)-ARRAY['status','service','price','updated_at','version','active_revision_id','closed_by','closure_reason','event_key']) IS DISTINCT FROM
    (to_jsonb(OLD)-ARRAY['status','service','price','updated_at','version','active_revision_id','closed_by','closure_reason','event_key']) THEN RAISE EXCEPTION 'immutable_request'; END IF;
 NEW.updated_at:=clock_timestamp(); RETURN NEW;
END; $f$;
CREATE OR REPLACE FUNCTION public.validate_quote_transition() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
 IF current_user<>'postgres' THEN RAISE EXCEPTION 'approved_commerce_workflow_required' USING ERRCODE='42501'; END IF;
 IF NOT ((OLD.status='Pending' AND NEW.status IN ('Sent','Rejected','Withdrawn','Expired')) OR
         (OLD.status='Sent' AND NEW.status IN ('Sent','Accepted','Rejected','Withdrawn','Expired'))) THEN RAISE EXCEPTION 'invalid_quote_transition'; END IF;
 IF NEW.status IN ('Sent','Accepted') AND (NEW.price IS NULL OR NEW.price<=0 OR NEW.active_revision_id IS NULL OR nullif(btrim(NEW.service),'') IS NULL) THEN RAISE EXCEPTION 'offer_required'; END IF;
 IF NEW.version<>OLD.version+1 THEN RAISE EXCEPTION 'invalid_quote_version'; END IF;
 RETURN NEW;
END; $f$;
CREATE OR REPLACE FUNCTION public.protect_quote_payment_fields() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
 IF current_user<>'postgres' THEN RAISE EXCEPTION 'approved_commerce_workflow_required' USING ERRCODE='42501'; END IF;
 IF (to_jsonb(NEW)-ARRAY['status','paid_date']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','paid_date']) THEN RAISE EXCEPTION 'immutable_schedule'; END IF;
 RETURN NEW;
END; $f$;
CREATE FUNCTION step120_private.planning_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
 IF TG_OP<>'INSERT' AND OLD.booking_id IS NOT NULL AND current_user<>'postgres' THEN RAISE EXCEPTION 'managed_booking_projection' USING ERRCODE='42501'; END IF;
 IF TG_OP<>'DELETE' AND NEW.booking_id IS NOT NULL AND current_user<>'postgres' THEN RAISE EXCEPTION 'managed_booking_projection' USING ERRCODE='42501'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END; $f$;
CREATE FUNCTION step120_private.booking_identity_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'booking_history_is_not_deletable'; END IF;
 IF (to_jsonb(NEW)-ARRAY['status','version','settlement_total','updated_at']) IS DISTINCT FROM
    (to_jsonb(OLD)-ARRAY['status','version','settlement_total','updated_at']) THEN RAISE EXCEPTION 'immutable_booking_identity'; END IF;
 IF NEW.version<>OLD.version+1 THEN RAISE EXCEPTION 'invalid_booking_version'; END IF;
 RETURN NEW;
END; $f$;
CREATE FUNCTION step120_private.calendar_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE old_vendor uuid; new_vendor uuid; v uuid;
BEGIN
 IF TG_OP<>'INSERT' THEN old_vendor:=OLD.vendor_profile_id; END IF;
 IF TG_OP<>'DELETE' THEN new_vendor:=NEW.vendor_profile_id; END IF;
 IF current_user<>'postgres' AND ((TG_OP<>'INSERT' AND (OLD.booking_id IS NOT NULL OR OLD.event_type='booking')) OR (TG_OP<>'DELETE' AND (NEW.booking_id IS NOT NULL OR NEW.event_type='booking'))) THEN
  RAISE EXCEPTION 'managed_booking_projection' USING ERRCODE='42501'; END IF;
 FOR v IN SELECT DISTINCT x FROM unnest(ARRAY[old_vendor,new_vendor]) x WHERE x IS NOT NULL ORDER BY x LOOP
   PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('120:vendor:'||v::text,120));
 END LOOP;
 IF TG_OP<>'INSERT' AND OLD.booking_id IS NOT NULL AND TG_OP='UPDATE' THEN RAISE EXCEPTION 'booking_calendar_is_not_editable'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END; $f$;
CREATE FUNCTION step120_private.history_delete_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
 IF EXISTS(SELECT 1 FROM public.quotes q WHERE q.wedding_id=OLD.id) OR EXISTS(SELECT 1 FROM public.bookings b WHERE b.wedding_id=OLD.id) THEN
   RAISE EXCEPTION 'commercial_history_requires_archive' USING ERRCODE='23503'; END IF;
 RETURN OLD;
END; $f$;
-- Dedicated consistency trigger proves Accepted never commits without its booking,
-- and every noncancelled booking has exactly its linked calendar/planning projection.
CREATE FUNCTION step120_private.assert_booking_consistency(p_booking uuid) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE b public.bookings%ROWTYPE; q public.quotes%ROWTYPE; r public.quote_revisions%ROWTYPE;
BEGIN
 SELECT * INTO b FROM public.bookings WHERE id=p_booking;
 IF NOT FOUND THEN RAISE EXCEPTION 'missing_booking'; END IF;
 SELECT * INTO q FROM public.quotes WHERE id=b.quote_id;
 SELECT * INTO r FROM public.quote_revisions WHERE id=b.revision_id;
 IF q.status IS DISTINCT FROM 'Accepted' OR q.active_revision_id IS DISTINCT FROM b.revision_id OR b.agreed_amount IS DISTINCT FROM r.price OR b.currency IS DISTINCT FROM r.currency
   OR b.event_date IS DISTINCT FROM q.event_date OR b.buyer_owner_id IS DISTINCT FROM q.buyer_owner_id OR b.vendor_owner_id IS DISTINCT FROM q.vendor_owner_id THEN RAISE EXCEPTION 'inconsistent_accepted_contract'; END IF;
 IF (SELECT count(*) FROM public.vendor_calendar_events WHERE booking_id=b.id) <> (CASE WHEN b.status='Cancelled' THEN 0 ELSE 1 END) THEN RAISE EXCEPTION 'inconsistent_calendar_projection'; END IF;
 IF (SELECT count(*) FROM public.wedding_vendors WHERE booking_id=b.id AND wedding_id=b.wedding_id AND vendor_profile_id=b.vendor_profile_id AND agreed_amount=b.agreed_amount AND status=CASE WHEN b.status='Cancelled' THEN 'Cancelled' ELSE 'Confirmed' END)<>1 THEN RAISE EXCEPTION 'inconsistent_planning_projection'; END IF;
END; $f$;
CREATE FUNCTION step120_private.check_booking_consistency() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE q public.quotes%ROWTYPE; old_booking uuid; new_booking uuid; candidate uuid;
BEGIN
 IF TG_TABLE_NAME='quotes' THEN
   SELECT * INTO q FROM public.quotes WHERE id=NEW.id;
   IF q.status IS DISTINCT FROM 'Accepted' THEN RETURN NULL; END IF;
   SELECT id INTO new_booking FROM public.bookings WHERE quote_id=q.id;
   IF NOT FOUND THEN RAISE EXCEPTION 'accepted_quote_without_booking'; END IF;
 ELSIF TG_TABLE_NAME='bookings' THEN
   IF TG_OP<>'INSERT' THEN old_booking:=OLD.id; END IF;
   IF TG_OP<>'DELETE' THEN new_booking:=NEW.id; END IF;
 ELSE
   IF TG_OP<>'INSERT' THEN old_booking:=OLD.booking_id; END IF;
   IF TG_OP<>'DELETE' THEN new_booking:=NEW.booking_id; END IF;
 END IF;
 -- UPDATE must validate the previous booking even if NEW.booking_id is NULL.
 FOR candidate IN SELECT DISTINCT x FROM unnest(ARRAY[old_booking,new_booking]) x WHERE x IS NOT NULL ORDER BY x LOOP
   PERFORM step120_private.assert_booking_consistency(candidate);
 END LOOP;
 RETURN NULL;
END; $f$;

CREATE TRIGGER step120_quote_writes BEFORE INSERT OR DELETE ON public.quotes FOR EACH ROW EXECUTE FUNCTION step120_private.writer_guard();
CREATE TRIGGER step120_schedule_writes BEFORE INSERT OR DELETE ON public.quote_payments FOR EACH ROW EXECUTE FUNCTION step120_private.writer_guard();
CREATE TRIGGER step120_planning_writes BEFORE INSERT OR UPDATE OR DELETE ON public.wedding_vendors FOR EACH ROW EXECUTE FUNCTION step120_private.planning_guard();
CREATE TRIGGER step120_calendar_serialization BEFORE INSERT OR UPDATE OR DELETE ON public.vendor_calendar_events FOR EACH ROW EXECUTE FUNCTION step120_private.calendar_guard();
CREATE TRIGGER step120_wedding_retention BEFORE DELETE ON public.weddings FOR EACH ROW EXECUTE FUNCTION step120_private.history_delete_guard();
CREATE TRIGGER step120_booking_identity BEFORE UPDATE OR DELETE ON public.bookings FOR EACH ROW EXECUTE FUNCTION step120_private.booking_identity_guard();
DO $guards$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['wedding_commerce_grants','quote_revisions','bookings','booking_cancellations','booking_payment_entries','booking_payment_allocations','booking_payment_events','commerce_events'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE TRIGGER step120_writer BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION step120_private.writer_guard()',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['quote_revisions','booking_payment_entries','booking_payment_allocations','booking_payment_events','commerce_events'] LOOP
  EXECUTE format('CREATE TRIGGER step120_immutable BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION step120_private.append_only()',t);
 END LOOP;
END $guards$;
CREATE CONSTRAINT TRIGGER step120_quote_consistency AFTER INSERT OR UPDATE ON public.quotes DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION step120_private.check_booking_consistency();
CREATE CONSTRAINT TRIGGER step120_booking_consistency AFTER INSERT OR UPDATE ON public.bookings DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION step120_private.check_booking_consistency();
CREATE CONSTRAINT TRIGGER step120_calendar_consistency AFTER INSERT OR UPDATE OR DELETE ON public.vendor_calendar_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION step120_private.check_booking_consistency();
CREATE CONSTRAINT TRIGGER step120_planning_consistency AFTER INSERT OR UPDATE OR DELETE ON public.wedding_vendors DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION step120_private.check_booking_consistency();

CREATE FUNCTION step120_private.payment_totals(p_booking uuid) RETURNS jsonb
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $f$
 WITH sums AS (
 SELECT coalesce(sum(e.amount*e.direction) FILTER(WHERE step120_private.entry_state(e.id)='Acknowledged'),0) net,
 coalesce(sum(e.amount*e.direction) FILTER(WHERE e.is_advance AND step120_private.entry_state(e.id)='Acknowledged'),0) advance,
 coalesce(sum(e.amount) FILTER(WHERE e.kind='payment' AND step120_private.entry_state(e.id) IN ('Reported','Disputed')),0) pending
 FROM public.booking_payment_entries e WHERE e.booking_id=p_booking)
 SELECT jsonb_build_object('agreed_total',b.agreed_amount::text,'currency',b.currency,
 'acknowledged_paid',s.net::text,'advance_paid',s.advance::text,'reported_pending',s.pending::text,
 'unallocated_paid',(s.net-coalesce((SELECT sum(a.amount*e.direction) FROM public.booking_payment_allocations a JOIN public.booking_payment_entries e ON e.id=a.entry_id WHERE e.booking_id=p_booking AND step120_private.entry_state(e.id)='Acknowledged'),0))::text,
 'settlement_pending',b.status='Cancelled' AND b.settlement_total IS NULL,
 'outstanding',CASE WHEN b.status='Cancelled' AND b.settlement_total IS NULL THEN NULL ELSE greatest(coalesce(b.settlement_total,b.agreed_amount)-s.net,0)::text END,
 'refund_due',CASE WHEN b.status='Cancelled' AND b.settlement_total IS NULL THEN NULL ELSE greatest(s.net-coalesce(b.settlement_total,b.agreed_amount),0)::text END,
 'independently_verified',false)
 FROM public.bookings b CROSS JOIN sums s WHERE b.id=p_booking
$f$;
CREATE FUNCTION step120_private.validate_ledger(p_booking uuid,p_prior_net numeric) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE b public.bookings%ROWTYPE; net numeric; advance numeric; cap numeric; allocated numeric;
BEGIN
 SELECT * INTO b FROM public.bookings WHERE id=p_booking;
 SELECT coalesce(sum(amount*direction),0),coalesce(sum(amount*direction) FILTER(WHERE is_advance),0)
 INTO net,advance FROM public.booking_payment_entries WHERE booking_id=p_booking AND step120_private.entry_state(id)='Acknowledged';
 cap:=coalesce(b.settlement_total,b.agreed_amount);
 IF net<0 OR net>b.agreed_amount OR advance<0 OR advance>net OR (net>cap AND net>p_prior_net) THEN RAISE EXCEPTION 'total_exceeded' USING ERRCODE='23514'; END IF;
 SELECT coalesce(sum(a.amount*e.direction),0) INTO allocated FROM public.booking_payment_allocations a JOIN public.booking_payment_entries e ON e.id=a.entry_id WHERE e.booking_id=p_booking AND step120_private.entry_state(e.id)='Acknowledged';
 IF allocated<0 OR allocated>net OR EXISTS(SELECT 1 FROM public.booking_payment_entries e WHERE e.booking_id=p_booking AND (SELECT coalesce(sum(a.amount),0) FROM public.booking_payment_allocations a WHERE a.entry_id=e.id)>e.amount) THEN RAISE EXCEPTION 'allocation_total_exceeded'; END IF;
 IF EXISTS(
  SELECT 1 FROM public.booking_payment_entries root WHERE root.booking_id=p_booking AND root.kind<>'correction'
  AND step120_private.entry_state(root.id)='Acknowledged' AND
  ((root.kind='payment' AND root.amount+coalesce((SELECT sum(c.amount*c.direction) FROM public.booking_payment_entries c WHERE c.corrects_entry_id=root.id AND step120_private.entry_state(c.id)='Acknowledged'),0)<0)
  OR (root.kind='refund' AND -root.amount+coalesce((SELECT sum(c.amount*c.direction) FROM public.booking_payment_entries c WHERE c.corrects_entry_id=root.id AND step120_private.entry_state(c.id)='Acknowledged'),0)>0))) THEN RAISE EXCEPTION 'correction_changes_original_payment_kind'; END IF;
 IF EXISTS(SELECT 1 FROM public.quote_payments s WHERE s.revision_id=b.revision_id AND
  (coalesce((SELECT sum(a.amount*e.direction) FROM public.booking_payment_allocations a JOIN public.booking_payment_entries e ON e.id=a.entry_id WHERE a.installment_id=s.id AND step120_private.entry_state(e.id)='Acknowledged'),0)<0
   OR coalesce((SELECT sum(a.amount*e.direction) FROM public.booking_payment_allocations a JOIN public.booking_payment_entries e ON e.id=a.entry_id WHERE a.installment_id=s.id AND step120_private.entry_state(e.id)='Acknowledged'),0)>s.amount)) THEN RAISE EXCEPTION 'installment_allocation_exceeded'; END IF;
 -- Compatibility flags are server-derived only; no independent payment source.
 UPDATE public.quote_payments s SET
 status=CASE WHEN (SELECT coalesce(sum(a.amount*e.direction),0) FROM public.booking_payment_allocations a JOIN public.booking_payment_entries e ON e.id=a.entry_id WHERE a.installment_id=s.id AND step120_private.entry_state(e.id)='Acknowledged')=s.amount THEN 'Paid' ELSE 'Pending' END,
 paid_date=CASE WHEN (SELECT coalesce(sum(a.amount*e.direction),0) FROM public.booking_payment_allocations a JOIN public.booking_payment_entries e ON e.id=a.entry_id WHERE a.installment_id=s.id AND step120_private.entry_state(e.id)='Acknowledged')=s.amount
 THEN (SELECT max(e.occurred_on) FROM public.booking_payment_allocations a JOIN public.booking_payment_entries e ON e.id=a.entry_id WHERE a.installment_id=s.id AND step120_private.entry_state(e.id)='Acknowledged') ELSE NULL END
 WHERE s.revision_id=b.revision_id;
END; $f$;
CREATE FUNCTION step120_private.quote_dto(p_quote uuid) RETURNS jsonb
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $f$
 SELECT to_jsonb(q)||jsonb_build_object(
 'estimated_budget',q.estimated_budget::text,'price',q.price::text,
 'effective_status',CASE WHEN (q.status='Sent' AND r.expires_at<=statement_timestamp()) OR (q.status='Pending' AND q.event_date<=(statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date) THEN 'Expired' ELSE q.status END,
 'revisions',coalesce((SELECT jsonb_agg(to_jsonb(x)||jsonb_build_object('price',x.price::text) ORDER BY x.revision_no) FROM public.quote_revisions x WHERE x.quote_id=q.id),'[]'::jsonb),
 'schedule',coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'revision_id',s.revision_id,'description',s.description,'amount',s.amount::text,'due_date',s.due_date) ORDER BY s.due_date,s.id) FROM public.quote_payments s WHERE s.quote_id=q.id),'[]'::jsonb),
 'booking', (SELECT jsonb_build_object('id',b.id,'status',b.status,'version',b.version) FROM public.bookings b WHERE b.quote_id=q.id))
 FROM public.quotes q LEFT JOIN public.quote_revisions r ON r.id=q.active_revision_id WHERE q.id=p_quote
$f$;
CREATE FUNCTION step120_private.booking_dto(p_booking uuid) RETURNS jsonb
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path='' AS $f$
 SELECT (to_jsonb(b)-'settlement_total')||jsonb_build_object('agreed_amount',b.agreed_amount::text,
 'settlement_total',CASE WHEN step120_private.booking_side(b.id,'payments') IS NOT NULL THEN b.settlement_total::text END,
 'planning_vendor_id',(SELECT v.id FROM public.wedding_vendors v WHERE v.booking_id=b.id),
 'cancellations',coalesce((SELECT jsonb_agg((to_jsonb(c)-'proposed_settlement')||jsonb_build_object('proposed_settlement',CASE WHEN step120_private.booking_side(b.id,'payments') IS NOT NULL THEN c.proposed_settlement::text END) ORDER BY c.requested_at,c.id) FROM public.booking_cancellations c WHERE c.booking_id=b.id),'[]'::jsonb),
 'payment_totals',CASE WHEN step120_private.booking_side(b.id,'payments') IS NOT NULL THEN step120_private.payment_totals(b.id) ELSE NULL END,
 'payments',CASE WHEN step120_private.booking_side(b.id,'payments') IS NOT NULL THEN coalesce((SELECT jsonb_agg(to_jsonb(e)||jsonb_build_object('amount',e.amount::text,'state',step120_private.entry_state(e.id),
 'allocations',coalesce((SELECT jsonb_agg(to_jsonb(a)||jsonb_build_object('amount',a.amount::text) ORDER BY a.id) FROM public.booking_payment_allocations a WHERE a.entry_id=e.id),'[]'::jsonb),
 'annotations',coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.id) FROM public.commerce_events a WHERE a.scope='payments' AND a.action='annotate_payment' AND a.detail->>'entry_id'=e.id::text),'[]'::jsonb),
 'events',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.id) FROM public.booking_payment_events x WHERE x.entry_id=e.id),'[]'::jsonb)) ORDER BY e.created_at,e.id) FROM public.booking_payment_entries e WHERE e.booking_id=b.id),'[]'::jsonb) ELSE NULL END)
 FROM public.bookings b WHERE b.id=p_booking
$f$;

-- Receipts contain only stable operation identifiers/requirements, never financial DTOs.
CREATE FUNCTION step120_private.render_receipt(p_receipt jsonb) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SET search_path='' AS $f$
DECLARE action text:=p_receipt->>'action'; wid uuid:=(p_receipt->>'wedding_id')::uuid;
 qid uuid:=(p_receipt->>'quote_id')::uuid; bid uuid:=(p_receipt->>'booking_id')::uuid; side text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required' USING ERRCODE='42501'; END IF;
 IF action='planner_access' THEN
   IF NOT EXISTS(SELECT 1 FROM public.weddings WHERE id=wid AND owner_id=auth.uid())
      OR step120_private.has_scope(wid,'quotes') IS NOT TRUE THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
   RETURN jsonb_build_object('wedding_id',wid,'planner_id',p_receipt->>'planner_id');
 ELSIF action IN ('request_quote','publish_quote','close_quote','accept_quote') THEN
   side:=step120_private.quote_side(qid,'quotes');
   IF side IS NULL OR (action='publish_quote' AND side IS DISTINCT FROM 'vendor')
      OR (action IN ('request_quote','accept_quote') AND side IS DISTINCT FROM 'buyer') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
   IF action='accept_quote' THEN
     IF step120_private.quote_side(qid,'bookings') IS DISTINCT FROM 'buyer' THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
     RETURN jsonb_build_object('booking_id',bid,'quote_id',qid,'version',p_receipt->'version','already_accepted',p_receipt->'already_accepted');
   END IF;
   RETURN step120_private.quote_dto(qid);
 ELSIF action IN ('request_cancellation','resolve_cancellation','complete_booking','report_payment','supersede_payment','resolve_payment','annotate_payment') THEN
   side:=step120_private.booking_side(bid,CASE WHEN action IN ('report_payment','supersede_payment','resolve_payment','annotate_payment') THEN 'payments' ELSE 'bookings' END);
   IF side IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
   IF coalesce((p_receipt->>'requires_payments')::boolean,false) AND step120_private.booking_side(bid,'payments') IS NULL THEN
     RAISE EXCEPTION 'payments_scope_required' USING ERRCODE='42501'; END IF;
   IF action IN ('report_payment','supersede_payment') THEN
     RETURN jsonb_build_object('entry_id',p_receipt->>'entry_id','booking',step120_private.booking_dto(bid));
   END IF;
   RETURN step120_private.booking_dto(bid);
 ELSE RAISE EXCEPTION 'invalid_receipt'; END IF;
END; $f$;

-- One bounded action dispatcher; no arbitrary SQL, columns, statuses or actor IDs.
-- Every branch checks its own exact payload keys and state/side authority.
CREATE FUNCTION public.step120_commerce(p_action text,p_key uuid,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE
 uid uuid:=auth.uid(); wid uuid; vid uuid; qid uuid; bid uuid; side text; scope_name text;
 q public.quotes%ROWTYPE; b public.bookings%ROWTYPE; w public.weddings%ROWTYPE;
 v public.vendor_profiles%ROWTYPE; r public.quote_revisions%ROWTYPE;
 c public.booking_cancellations%ROWTYPE; e public.booking_payment_entries%ROWTYPE; root public.booking_payment_entries%ROWTYPE; replaced public.booking_payment_entries%ROWTYPE;
 cached jsonb; receipt jsonb; requires_payments boolean:=false; result jsonb; item jsonb; total numeric; n numeric; prior_net numeric; previous_grant jsonb; allocations jsonb; allocated_total numeric;
 issued timestamptz; expires timestamptz; event_day date; rev_id uuid; line_id uuid; installment uuid;
 state text; decision text; reference_value text; similar_report boolean; permissions text[]; planner uuid;
BEGIN
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'read_committed_required' USING ERRCODE='25000'; END IF;
 IF uid IS NULL OR p_key IS NULL OR p_action IS NULL OR p_data IS NULL OR jsonb_typeof(p_data)<>'object' THEN RAISE EXCEPTION 'authentication_or_payload_required' USING ERRCODE='42501'; END IF;
 IF length(p_data::text)>64000 THEN RAISE EXCEPTION 'payload_too_large' USING ERRCODE='22023'; END IF;
 IF p_action='planner_access' THEN
  PERFORM step120_private.keys(p_data,ARRAY['wedding_id','planner_id','permissions','expires_at','revoke']);
  wid:=(p_data->>'wedding_id')::uuid;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('120:wedding:'||wid::text,120));
  SELECT * INTO w FROM public.weddings WHERE id=wid FOR SHARE;
  IF NOT FOUND OR w.owner_id<>uid OR NOT step120_private.has_scope(wid,'quotes') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  planner:=(p_data->>'planner_id')::uuid;
  IF planner=uid OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=planner AND role='planner') THEN RAISE EXCEPTION 'invalid_planner' USING ERRCODE='22023'; END IF;
  cached:=step120_private.begin_action(p_action,p_key,p_data); IF cached IS NOT NULL THEN RETURN step120_private.render_receipt(cached); END IF;
  SELECT to_jsonb(g) INTO previous_grant FROM public.wedding_commerce_grants g WHERE g.wedding_id=wid AND g.planner_id=planner;
  IF coalesce((p_data->>'revoke')::boolean,false) THEN
    UPDATE public.wedding_commerce_grants SET revoked_at=clock_timestamp() WHERE wedding_id=wid AND planner_id=planner;
  ELSE
    IF jsonb_typeof(p_data->'permissions')<>'array' THEN RAISE EXCEPTION 'permissions_required'; END IF;
    SELECT array_agg(DISTINCT x) INTO permissions FROM jsonb_array_elements_text(p_data->'permissions') x;
    IF permissions IS NULL OR cardinality(permissions)=0 OR NOT permissions<@ARRAY['quotes','bookings','payments']::text[] THEN RAISE EXCEPTION 'invalid_permissions'; END IF;
    IF nullif(p_data->>'expires_at','')::timestamptz<=clock_timestamp() THEN RAISE EXCEPTION 'grant_already_expired'; END IF;
    INSERT INTO public.wedding_commerce_grants(wedding_id,planner_id,permissions,granted_by,expires_at)
    VALUES(wid,planner,permissions,uid,nullif(p_data->>'expires_at','')::timestamptz)
    ON CONFLICT(wedding_id,planner_id) DO UPDATE SET permissions=excluded.permissions,granted_by=uid,granted_at=clock_timestamp(),expires_at=excluded.expires_at,revoked_at=NULL;
  END IF;
  PERFORM step120_private.audit(wid,NULL,'access',p_action,planner,jsonb_build_object('revoked',coalesce((p_data->>'revoke')::boolean,false),'permissions',permissions,'previous_grant',previous_grant,'expires_at',p_data->>'expires_at'));
  receipt:=jsonb_build_object('action',p_action,'wedding_id',wid,'planner_id',planner);
  PERFORM step120_private.finish_action(p_key,receipt);
  RETURN step120_private.render_receipt(receipt);
 ELSIF p_action='request_quote' THEN
  PERFORM step120_private.keys(p_data,ARRAY['wedding_id','vendor_profile_id','event_date','ceremony','requirements','estimated_budget','notes']);
  wid:=(p_data->>'wedding_id')::uuid; vid:=(p_data->>'vendor_profile_id')::uuid;
 ELSE
  IF p_action IN ('publish_quote','close_quote','accept_quote') THEN
    qid:=(p_data->>'quote_id')::uuid;
    SELECT * INTO q FROM public.quotes WHERE id=qid;
    IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
    wid:=q.wedding_id; vid:=q.vendor_profile_id;
  ELSIF p_action IN ('request_cancellation','resolve_cancellation','complete_booking','report_payment','supersede_payment','resolve_payment','annotate_payment') THEN
    bid:=(p_data->>'booking_id')::uuid;
    SELECT * INTO b FROM public.bookings WHERE id=bid;
    IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
    wid:=b.wedding_id; vid:=b.vendor_profile_id;
  ELSE RAISE EXCEPTION 'unknown_action' USING ERRCODE='22023'; END IF;
 END IF;
 IF wid IS NULL OR vid IS NULL THEN RAISE EXCEPTION 'missing_identity' USING ERRCODE='22023'; END IF;
 -- Global order: wedding access/ownership, vendor capacity, quote/booking row,
 -- actor idempotency. Calendar DML takes capacity only and never a wedding lock.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('120:wedding:'||wid::text,120));
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('120:vendor:'||vid::text,120));
 SELECT * INTO w FROM public.weddings WHERE id=wid FOR SHARE;
 SELECT * INTO v FROM public.vendor_profiles WHERE id=vid FOR SHARE;
 IF v.id IS NULL OR v.is_demo OR v.owner_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=v.owner_id AND role='vendor') THEN RAISE EXCEPTION 'vendor_unavailable' USING ERRCODE='42501'; END IF;
 IF p_action='request_quote' THEN
  IF NOT step120_private.has_scope(wid,'quotes') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  side:='buyer';
 ELSIF qid IS NOT NULL THEN
  SELECT * INTO q FROM public.quotes WHERE id=qid FOR UPDATE;
  side:=step120_private.quote_side(qid,'quotes');
  IF q.buyer_owner_id<>w.owner_id OR q.vendor_owner_id<>v.owner_id THEN RAISE EXCEPTION 'party_changed' USING ERRCODE='42501'; END IF;
 ELSE
  SELECT * INTO b FROM public.bookings WHERE id=bid FOR UPDATE;
  scope_name:=CASE WHEN p_action IN ('report_payment','supersede_payment','resolve_payment','annotate_payment') THEN 'payments' ELSE 'bookings' END;
  side:=step120_private.booking_side(bid,scope_name);
  IF b.buyer_owner_id<>w.owner_id OR b.vendor_owner_id<>v.owner_id THEN RAISE EXCEPTION 'party_changed' USING ERRCODE='42501'; END IF;
 END IF;
 IF side IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 -- All replays go through the checked renderer; no stored permission-sensitive body.
 IF p_action='accept_quote' AND (side='buyer' AND step120_private.has_scope(wid,'bookings')) IS NOT TRUE THEN
   RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 cached:=step120_private.begin_action(p_action,p_key,p_data); IF cached IS NOT NULL THEN RETURN step120_private.render_receipt(cached); END IF;
 IF qid IS NOT NULL AND (p_data->>'expected_version')::bigint IS DISTINCT FROM q.version THEN RAISE EXCEPTION 'stale_revision' USING ERRCODE='40001'; END IF;
 IF bid IS NOT NULL AND (p_data->>'expected_version')::bigint IS DISTINCT FROM b.version THEN RAISE EXCEPTION 'stale_booking' USING ERRCODE='40001'; END IF;

 IF p_action='request_quote' THEN
  IF p_data->>'event_date' !~ '^\d{4}-\d{2}-\d{2}$' THEN RAISE EXCEPTION 'invalid_event_date'; END IF;
  event_day:=(p_data->>'event_date')::date;
  IF event_day<=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date OR length(btrim(coalesce(p_data->>'requirements','')))<10 OR length(p_data->>'requirements')>20000 OR length(coalesce(p_data->>'notes',''))>4000 OR length(coalesce(p_data->>'ceremony',''))>200 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  -- Only housekeeping for this owned wedding/vendor; no cross-wedding locks.
  WITH expired AS (UPDATE public.quotes oldq SET status='Expired',version=version+1,closed_by=uid,closure_reason='Server-evaluated request or offer deadline passed'
   WHERE oldq.wedding_id=wid AND oldq.vendor_profile_id=vid AND ((oldq.status='Sent' AND EXISTS(SELECT 1 FROM public.quote_revisions x WHERE x.id=oldq.active_revision_id AND x.expires_at<=clock_timestamp()))
    OR (oldq.status='Pending' AND oldq.event_date<=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date)) RETURNING id)
   INSERT INTO public.commerce_events(wedding_id,vendor_profile_id,scope,actor_id,action,entity_id,detail) SELECT wid,vid,'quotes',uid,'expire_quote',id,'{"server_evaluated":true}'::jsonb FROM expired;
  IF EXISTS(SELECT 1 FROM public.quotes WHERE wedding_id=wid AND vendor_profile_id=vid AND event_date=event_day AND event_key=lower(regexp_replace(btrim(coalesce(p_data->>'ceremony','')),'\s+',' ','g')) AND status IN ('Pending','Sent')) THEN RAISE EXCEPTION 'duplicate_request' USING ERRCODE='23505'; END IF;
  INSERT INTO public.quotes(vendor_profile_id,wedding_id,requester_id,requester_role,requester_name,couple_names,event_date,ceremony,message,buyer_owner_id,vendor_owner_id,estimated_budget,optional_notes)
  SELECT vid,wid,uid,p.role,p.full_name,w.couple_names,event_day,btrim(coalesce(p_data->>'ceremony','')),btrim(p_data->>'requirements'),w.owner_id,v.owner_id,
   CASE WHEN nullif(p_data->>'estimated_budget','') IS NOT NULL THEN step120_private.money(p_data->>'estimated_budget',true) END,coalesce(p_data->>'notes','') FROM public.profiles p WHERE p.id=uid RETURNING id INTO qid;
  PERFORM step120_private.audit(wid,vid,'quotes',p_action,qid);
 
 ELSIF p_action='publish_quote' THEN
  PERFORM step120_private.keys(p_data,ARRAY['quote_id','expected_version','price','description','terms','schedule']);
  IF side<>'vendor' OR q.status NOT IN ('Pending','Sent') THEN RAISE EXCEPTION 'invalid_transition' USING ERRCODE='42501'; END IF;
  IF q.status='Sent' AND EXISTS(SELECT 1 FROM public.quote_revisions WHERE id=q.active_revision_id AND expires_at<=clock_timestamp()) THEN RAISE EXCEPTION 'quote_expired'; END IF;
  n:=step120_private.money(p_data->>'price'); issued:=clock_timestamp();
  expires:=least(((issued AT TIME ZONE 'Asia/Kolkata')+interval '7 days') AT TIME ZONE 'Asia/Kolkata',q.event_date::timestamp AT TIME ZONE 'Asia/Kolkata');
  IF expires<=issued THEN RAISE EXCEPTION 'quote_expired'; END IF;
  IF jsonb_typeof(coalesce(p_data->'schedule','[]'::jsonb))<>'array' OR jsonb_array_length(coalesce(p_data->'schedule','[]'::jsonb))>50 THEN RAISE EXCEPTION 'invalid_schedule'; END IF;
  INSERT INTO public.quote_revisions(quote_id,revision_no,price,description,terms,issued_at,expires_at,issued_by)
  VALUES(qid,q.version,n,btrim(p_data->>'description'),coalesce(p_data->>'terms',''),issued,expires,uid) RETURNING id INTO rev_id;
  total:=0;
  FOR item IN SELECT value FROM jsonb_array_elements(coalesce(p_data->'schedule','[]'::jsonb)) LOOP
    PERFORM step120_private.keys(item,ARRAY['description','amount','due_date']);
    IF length(btrim(coalesce(item->>'description','')))=0 OR length(item->>'description')>500 THEN RAISE EXCEPTION 'invalid_schedule'; END IF;
    total:=total+step120_private.money(item->>'amount');
    INSERT INTO public.quote_payments(quote_id,revision_id,description,amount,due_date) VALUES(qid,rev_id,btrim(item->>'description'),step120_private.money(item->>'amount'),(item->>'due_date')::date);
  END LOOP;
  IF jsonb_array_length(coalesce(p_data->'schedule','[]'::jsonb))>0 AND total<>n THEN RAISE EXCEPTION 'schedule_total_mismatch'; END IF;
  UPDATE public.quotes SET status='Sent',price=n,service=btrim(p_data->>'description'),active_revision_id=rev_id,version=version+1 WHERE id=qid;
  PERFORM step120_private.audit(wid,vid,'quotes',p_action,qid,jsonb_build_object('revision_id',rev_id));
 
 ELSIF p_action='close_quote' THEN
  PERFORM step120_private.keys(p_data,ARRAY['quote_id','expected_version','decision','reason']);
  decision:=step120_private.decision(p_data,ARRAY['withdraw','reject']);
  IF (q.status='Sent' AND EXISTS(SELECT 1 FROM public.quote_revisions WHERE id=q.active_revision_id AND expires_at<=clock_timestamp())) OR (q.status='Pending' AND q.event_date<=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date) THEN RAISE EXCEPTION 'quote_expired'; END IF;
  IF (q.status IN ('Pending','Sent')) IS NOT TRUE OR length(btrim(coalesce(p_data->>'reason','')))=0 OR length(p_data->>'reason')>4000 THEN RAISE EXCEPTION 'invalid_transition'; END IF;
  IF ((decision='withdraw' AND (side='buyer' OR (side='vendor' AND q.status='Sent'))) OR (decision='reject' AND ((side='vendor' AND q.status='Pending') OR (side='buyer' AND q.status='Sent')))) IS NOT TRUE THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  UPDATE public.quotes SET status=CASE decision WHEN 'withdraw' THEN 'Withdrawn' ELSE 'Rejected' END,version=version+1,closed_by=uid,closure_reason=btrim(p_data->>'reason') WHERE id=qid;
  PERFORM step120_private.audit(wid,vid,'quotes',p_action,qid,jsonb_build_object('decision',decision));
 ELSIF p_action='accept_quote' THEN
  PERFORM step120_private.keys(p_data,ARRAY['quote_id','expected_version','revision_id']);
  IF side<>'buyer' OR NOT step120_private.has_scope(wid,'bookings') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF q.status='Accepted' THEN
    IF q.active_revision_id IS DISTINCT FROM (p_data->>'revision_id')::uuid THEN RAISE EXCEPTION 'stale_revision' USING ERRCODE='40001'; END IF;
    SELECT id INTO bid FROM public.bookings WHERE quote_id=qid;
    result:=jsonb_build_object('booking_id',bid,'already_accepted',true);
  ELSE
    IF q.status<>'Sent' OR q.active_revision_id IS DISTINCT FROM (p_data->>'revision_id')::uuid THEN RAISE EXCEPTION 'stale_revision' USING ERRCODE='40001'; END IF;
    SELECT * INTO r FROM public.quote_revisions WHERE id=q.active_revision_id;
    IF r.expires_at<=clock_timestamp() THEN RAISE EXCEPTION 'quote_expired'; END IF;
    IF EXISTS(SELECT 1 FROM public.vendor_calendar_events WHERE vendor_profile_id=vid AND event_date=q.event_date AND event_type IN ('blocked','booking')) OR EXISTS(SELECT 1 FROM public.bookings WHERE vendor_profile_id=vid AND event_date=q.event_date AND status<>'Cancelled') THEN RAISE EXCEPTION 'unavailable_date' USING ERRCODE='23505'; END IF;
    INSERT INTO public.bookings(quote_id,revision_id,wedding_id,vendor_profile_id,buyer_owner_id,vendor_owner_id,event_date,agreed_amount,currency)
      VALUES(qid,r.id,wid,vid,q.buyer_owner_id,q.vendor_owner_id,q.event_date,r.price,r.currency) RETURNING id INTO bid;
    INSERT INTO public.vendor_calendar_events(vendor_profile_id,event_date,title,event_type,booking_id) VALUES(vid,q.event_date,'Confirmed booking','booking',bid);
    INSERT INTO public.wedding_vendors(wedding_id,vendor_profile_id,name,category,status,quoted_amount,agreed_amount,ceremony,booking_id)
      VALUES(wid,vid,v.business_name,v.category,'Confirmed',r.price,r.price,q.ceremony,bid);
    UPDATE public.quotes SET status='Accepted',version=version+1 WHERE id=qid;
    PERFORM step120_private.audit(wid,vid,'bookings',p_action,bid,jsonb_build_object('quote_id',qid,'revision_id',r.id));
    result:=jsonb_build_object('booking_id',bid,'quote_id',qid,'version',1);
  END IF;
 ELSIF p_action='request_cancellation' THEN
  PERFORM step120_private.keys(p_data,ARRAY['booking_id','expected_version','reason','kind','settlement_total']);
  state:=coalesce(p_data->>'kind','cancellation');
  IF (state='cancellation' AND b.status<>'Confirmed') OR (state='settlement' AND b.status<>'Cancelled') OR state NOT IN ('cancellation','settlement') THEN RAISE EXCEPTION 'invalid_transition'; END IF;
  IF length(btrim(coalesce(p_data->>'reason','')))=0 OR length(p_data->>'reason')>4000 THEN RAISE EXCEPTION 'reason_required'; END IF;
  n:=CASE WHEN nullif(p_data->>'settlement_total','') IS NOT NULL THEN step120_private.money(p_data->>'settlement_total',true) END;
  IF side='buyer' AND (n IS NOT NULL OR state='settlement') AND NOT step120_private.has_scope(wid,'payments') THEN RAISE EXCEPTION 'payments_scope_required' USING ERRCODE='42501'; END IF;
  requires_payments:=(n IS NOT NULL OR state='settlement');
  IF n>b.agreed_amount OR (state='settlement' AND n IS NULL) THEN RAISE EXCEPTION 'invalid_settlement'; END IF;
  INSERT INTO public.booking_cancellations(booking_id,kind,requester_id,requester_side,reason,proposed_settlement)
    VALUES(bid,state,uid,side,btrim(p_data->>'reason'),n) RETURNING id INTO line_id;
  UPDATE public.bookings SET status=CASE WHEN state='cancellation' THEN 'CancellationRequested' ELSE status END,version=version+1,updated_at=clock_timestamp() WHERE id=bid;
  PERFORM step120_private.audit(wid,vid,'bookings',p_action,bid,jsonb_build_object('request_id',line_id,'kind',state));
 ELSIF p_action='resolve_cancellation' THEN
  PERFORM step120_private.keys(p_data,ARRAY['booking_id','expected_version','request_id','decision','reason']);
  SELECT * INTO c FROM public.booking_cancellations WHERE id=(p_data->>'request_id')::uuid AND booking_id=bid FOR UPDATE;
  decision:=step120_private.decision(p_data,ARRAY['approve','decline','withdraw']);
  IF NOT FOUND OR c.status IS DISTINCT FROM 'Requested' THEN RAISE EXCEPTION 'invalid_transition'; END IF;
  IF ((decision='withdraw' AND side=c.requester_side) OR (decision IN ('approve','decline') AND side<>c.requester_side)) IS NOT TRUE THEN RAISE EXCEPTION 'counterparty_required' USING ERRCODE='42501'; END IF;
  IF decision='approve' AND c.proposed_settlement IS NOT NULL AND side='buyer' AND NOT step120_private.has_scope(wid,'payments') THEN RAISE EXCEPTION 'payments_scope_required' USING ERRCODE='42501'; END IF;
  requires_payments:=(decision='approve' AND c.proposed_settlement IS NOT NULL);
  IF length(coalesce(p_data->>'reason',''))>4000 THEN RAISE EXCEPTION 'reason_too_long'; END IF;
  UPDATE public.booking_cancellations SET status=CASE decision WHEN 'approve' THEN 'Approved' WHEN 'decline' THEN 'Declined' ELSE 'Withdrawn' END,decided_by=uid,decided_at=clock_timestamp(),decision_reason=coalesce(p_data->>'reason','') WHERE id=c.id;
  IF decision='approve' AND c.kind='cancellation' THEN
    UPDATE public.bookings SET status='Cancelled',settlement_total=c.proposed_settlement,version=version+1,updated_at=clock_timestamp() WHERE id=bid;
    DELETE FROM public.vendor_calendar_events WHERE booking_id=bid;
    UPDATE public.wedding_vendors SET status='Cancelled',updated_at=clock_timestamp() WHERE booking_id=bid;
  ELSIF decision='approve' AND c.kind='settlement' THEN
    UPDATE public.bookings SET settlement_total=c.proposed_settlement,version=version+1,updated_at=clock_timestamp() WHERE id=bid;
  ELSE UPDATE public.bookings SET status=CASE WHEN c.kind='cancellation' THEN 'Confirmed' ELSE status END,version=version+1,updated_at=clock_timestamp() WHERE id=bid;
  END IF;
  PERFORM step120_private.audit(wid,vid,'bookings',p_action,bid,jsonb_build_object('request_id',c.id,'decision',decision));
 ELSIF p_action='complete_booking' THEN
  PERFORM step120_private.keys(p_data,ARRAY['booking_id','expected_version']);
  IF b.status<>'Confirmed' OR b.event_date>=(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date THEN RAISE EXCEPTION 'invalid_transition'; END IF;
  UPDATE public.bookings SET status='Completed',version=version+1,updated_at=clock_timestamp() WHERE id=bid;
  PERFORM step120_private.audit(wid,vid,'bookings',p_action,bid);
 ELSIF p_action IN ('report_payment','supersede_payment') THEN
  PERFORM step120_private.keys(p_data,ARRAY['booking_id','expected_version','kind','amount','direction','occurred_on','installment_id','allocations','is_advance','reference','notes','corrects_entry_id','acknowledge_similar'] || CASE WHEN p_action='supersede_payment' THEN ARRAY['supersedes_entry_id'] ELSE ARRAY[]::text[] END);
  state:=p_data->>'kind'; n:=step120_private.money(p_data->>'amount');
  IF (p_data->>'occurred_on')::date>(clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date THEN RAISE EXCEPTION 'invalid_payment_date'; END IF;
  IF (state IN ('payment','refund','correction')) IS NOT TRUE THEN RAISE EXCEPTION 'invalid_payment_kind'; END IF;
  reference_value:=nullif(btrim(p_data->>'reference'),'');
  IF p_action='supersede_payment' THEN
    SELECT * INTO replaced FROM public.booking_payment_entries
     WHERE id=(p_data->>'supersedes_entry_id')::uuid AND booking_id=bid FOR UPDATE;
    IF NOT FOUND OR (replaced.kind IN ('payment','refund')) IS NOT TRUE
       OR state IS DISTINCT FROM replaced.kind OR replaced.reporter_side IS DISTINCT FROM side
       OR step120_private.entry_state(replaced.id) IS DISTINCT FROM 'Withdrawn'
       OR EXISTS(SELECT 1 FROM public.booking_payment_entries x WHERE x.supersedes_entry_id=replaced.id)
       OR length(btrim(coalesce(p_data->>'notes','')))=0 THEN
      RAISE EXCEPTION 'invalid_supersession' USING ERRCODE='42501'; END IF;
    -- Retain the root's reference; never edit/release its unique reservation.
    IF p_data ? 'reference' AND lower(btrim(reference_value)) IS DISTINCT FROM lower(btrim(replaced.reference)) THEN
      RAISE EXCEPTION 'supersession_reference_mismatch' USING ERRCODE='22023'; END IF;
    reference_value:=replaced.reference;
  END IF;
  IF state='correction' THEN
    SELECT * INTO root FROM public.booking_payment_entries WHERE id=(p_data->>'corrects_entry_id')::uuid AND booking_id=bid;
    IF NOT FOUND OR root.kind='correction' OR step120_private.entry_state(root.id)<>'Acknowledged' OR (p_data->>'direction')::int NOT IN (-1,1) THEN RAISE EXCEPTION 'invalid_correction'; END IF;
  ELSE
    IF p_data->>'corrects_entry_id' IS NOT NULL OR p_data->>'direction' IS NOT NULL THEN RAISE EXCEPTION 'unexpected_payment_field'; END IF;
    SELECT EXISTS(SELECT 1 FROM public.booking_payment_entries x WHERE x.booking_id=bid AND x.kind=state AND x.amount=n AND x.occurred_on=(p_data->>'occurred_on')::date AND step120_private.entry_state(x.id)<>'Withdrawn') INTO similar_report;
    IF similar_report AND NOT coalesce((p_data->>'acknowledge_similar')::boolean,false) THEN RAISE EXCEPTION 'possible_duplicate_payment' USING ERRCODE='23505'; END IF;
  END IF;
  installment:=CASE WHEN p_data ? 'allocations' THEN NULL WHEN state='correction' THEN root.installment_id ELSE nullif(p_data->>'installment_id','')::uuid END;
  IF installment IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.quote_payments WHERE id=installment AND revision_id=b.revision_id) THEN RAISE EXCEPTION 'cross_booking_installment' USING ERRCODE='42501'; END IF;
  line_id:=gen_random_uuid();
  INSERT INTO public.booking_payment_entries(id,booking_id,kind,amount,direction,occurred_on,installment_id,is_advance,reference,notes,corrects_entry_id,supersedes_entry_id,reference_root_id,reporter_id,reporter_side)
    VALUES(line_id,bid,state,n,CASE WHEN state='payment' THEN 1 WHEN state='refund' THEN -1 ELSE (p_data->>'direction')::smallint END,(p_data->>'occurred_on')::date,installment,
      CASE WHEN state='correction' THEN root.is_advance ELSE coalesce((p_data->>'is_advance')::boolean,false) END,reference_value,coalesce(p_data->>'notes',''),CASE WHEN state='correction' THEN root.id END,
      CASE WHEN p_action='supersede_payment' THEN replaced.id END,
      CASE WHEN p_action='supersede_payment' THEN replaced.reference_root_id ELSE line_id END,uid,side) RETURNING id INTO line_id;
  IF p_data ? 'allocations' AND p_data->>'installment_id' IS NOT NULL THEN RAISE EXCEPTION 'choose_single_or_split_allocation'; END IF;
  allocations:=coalesce(p_data->'allocations',CASE WHEN (SELECT installment_id FROM public.booking_payment_entries WHERE id=line_id) IS NOT NULL THEN jsonb_build_array(jsonb_build_object('installment_id',(SELECT installment_id FROM public.booking_payment_entries WHERE id=line_id),'amount',n::text)) ELSE '[]'::jsonb END);
  IF jsonb_typeof(allocations)<>'array' OR jsonb_array_length(allocations)>50 THEN RAISE EXCEPTION 'invalid_allocations'; END IF;
  allocated_total:=0;
  FOR item IN SELECT value FROM jsonb_array_elements(allocations) LOOP
    PERFORM step120_private.keys(item,ARRAY['installment_id','amount']);
    allocated_total:=allocated_total+step120_private.money(item->>'amount');
    INSERT INTO public.booking_payment_allocations(entry_id,booking_id,revision_id,installment_id,amount)
      VALUES(line_id,bid,b.revision_id,(item->>'installment_id')::uuid,step120_private.money(item->>'amount'));
  END LOOP;
  IF allocated_total>n THEN RAISE EXCEPTION 'allocation_total_exceeded'; END IF;
  UPDATE public.bookings SET version=version+1,updated_at=clock_timestamp() WHERE id=bid;
  PERFORM step120_private.audit(wid,vid,'payments',p_action,bid,jsonb_build_object('entry_id',line_id,'supersedes_entry_id',CASE WHEN p_action='supersede_payment' THEN replaced.id END,'similar_override',coalesce((p_data->>'acknowledge_similar')::boolean,false)));

 ELSIF p_action='annotate_payment' THEN
  PERFORM step120_private.keys(p_data,ARRAY['booking_id','expected_version','entry_id','notes']);
  IF NOT EXISTS(SELECT 1 FROM public.booking_payment_entries WHERE id=(p_data->>'entry_id')::uuid AND booking_id=bid) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  IF length(btrim(coalesce(p_data->>'notes','')))=0 OR length(p_data->>'notes')>4000 THEN RAISE EXCEPTION 'annotation_required'; END IF;
  PERFORM step120_private.audit(wid,vid,'payments',p_action,bid,jsonb_build_object('entry_id',p_data->>'entry_id','notes',btrim(p_data->>'notes'),'manual_annotation_not_acknowledgement',true));
  UPDATE public.bookings SET version=version+1,updated_at=clock_timestamp() WHERE id=bid;
 
 ELSIF p_action='resolve_payment' THEN
  PERFORM step120_private.keys(p_data,ARRAY['booking_id','expected_version','entry_id','decision','reason','acknowledge_similar']);
  SELECT * INTO e FROM public.booking_payment_entries WHERE id=(p_data->>'entry_id')::uuid AND booking_id=bid;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  state:=step120_private.entry_state(e.id); decision:=step120_private.decision(p_data,ARRAY['acknowledge','dispute','withdraw']);
  IF (state IN ('Reported','Disputed')) IS NOT TRUE THEN RAISE EXCEPTION 'invalid_transition'; END IF;
  IF ((decision='withdraw' AND side=e.reporter_side) OR (decision IN ('acknowledge','dispute') AND side<>e.reporter_side)) IS NOT TRUE THEN RAISE EXCEPTION 'counterparty_required' USING ERRCODE='42501'; END IF;
  IF decision='dispute' AND length(btrim(coalesce(p_data->>'reason','')))=0 THEN RAISE EXCEPTION 'reason_required'; END IF;
  IF decision='acknowledge' AND e.kind<>'correction' AND EXISTS(SELECT 1 FROM public.booking_payment_entries x WHERE x.booking_id=bid AND x.id<>e.id AND x.kind=e.kind AND x.amount=e.amount AND x.occurred_on=e.occurred_on AND step120_private.entry_state(x.id)<>'Withdrawn') AND NOT coalesce((p_data->>'acknowledge_similar')::boolean,false) THEN RAISE EXCEPTION 'possible_duplicate_payment'; END IF;
  prior_net:=(step120_private.payment_totals(bid)->>'acknowledged_paid')::numeric;
  INSERT INTO public.booking_payment_events(entry_id,event,actor_id,reason) VALUES(e.id,CASE decision WHEN 'acknowledge' THEN 'Acknowledged' WHEN 'dispute' THEN 'Disputed' ELSE 'Withdrawn' END,uid,coalesce(p_data->>'reason',''));
  PERFORM step120_private.validate_ledger(bid,prior_net);
  UPDATE public.bookings SET version=version+1,updated_at=clock_timestamp() WHERE id=bid;
  PERFORM step120_private.audit(wid,vid,'payments',p_action,bid,jsonb_build_object('entry_id',e.id,'decision',decision,'similar_override',coalesce((p_data->>'acknowledge_similar')::boolean,false)));
 END IF;
 receipt:=jsonb_strip_nulls(jsonb_build_object('action',p_action,'wedding_id',wid,'quote_id',qid,'booking_id',bid,
   'entry_id',CASE WHEN p_action IN ('report_payment','supersede_payment') THEN line_id END,
   'requires_payments',requires_payments,'version',CASE WHEN p_action='accept_quote' THEN result->'version' END,
   'already_accepted',CASE WHEN p_action='accept_quote' THEN result->'already_accepted' END));
 PERFORM step120_private.finish_action(p_key,receipt);
 RETURN step120_private.render_receipt(receipt);
END; $f$;

-- Old permissive policies are retained, with restrictive caps and revoked DML.
CREATE POLICY step120_quote_read ON public.quotes AS RESTRICTIVE FOR SELECT TO authenticated USING(step120_private.read_quote(id));
CREATE POLICY step120_quote_participants ON public.quotes FOR SELECT TO authenticated USING(step120_private.read_quote(id));
CREATE POLICY step120_schedule_read ON public.quote_payments AS RESTRICTIVE FOR SELECT TO authenticated USING(step120_private.quote_side(quote_id,'payments') IS NOT NULL);
CREATE POLICY step120_schedule_participants ON public.quote_payments FOR SELECT TO authenticated USING(step120_private.quote_side(quote_id,'payments') IS NOT NULL);
CREATE POLICY step120_grants_read ON public.wedding_commerce_grants FOR SELECT TO authenticated USING(planner_id=auth.uid() OR EXISTS(SELECT 1 FROM public.weddings w WHERE w.id=wedding_id AND w.owner_id=auth.uid()));
CREATE POLICY step120_revision_read ON public.quote_revisions FOR SELECT TO authenticated USING(step120_private.read_quote(quote_id));
CREATE POLICY step120_booking_read ON public.bookings FOR SELECT TO authenticated USING(step120_private.read_booking(id));
CREATE POLICY step120_cancellation_read ON public.booking_cancellations FOR SELECT TO authenticated USING(step120_private.booking_side(booking_id,'payments') IS NOT NULL);
CREATE POLICY step120_entry_read ON public.booking_payment_entries FOR SELECT TO authenticated USING(step120_private.booking_side(booking_id,'payments') IS NOT NULL);
CREATE POLICY step120_allocation_read ON public.booking_payment_allocations FOR SELECT TO authenticated USING(step120_private.booking_side(booking_id,'payments') IS NOT NULL);
CREATE POLICY step120_payment_events_read ON public.booking_payment_events FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.booking_payment_entries e WHERE e.id=entry_id));
CREATE POLICY step120_audit_read ON public.commerce_events FOR SELECT TO authenticated USING(
 (scope='access' AND EXISTS(SELECT 1 FROM public.weddings w WHERE w.id=wedding_id AND w.owner_id=auth.uid())) OR
 (scope='quotes' AND step120_private.read_quote(entity_id)) OR
 (scope='bookings' AND step120_private.booking_side(entity_id,'bookings') IS NOT NULL) OR
 (scope='payments' AND step120_private.booking_side(entity_id,'payments') IS NOT NULL));
-- No member receives amounts simply because of wedding_members membership.
-- Owner/delegate planning reads stay possible; vendors never read private planning notes.
CREATE POLICY step120_planning_finance_cap ON public.wedding_vendors AS RESTRICTIVE FOR SELECT TO authenticated USING(
 (step120_private.has_scope(wedding_id,'quotes') OR step120_private.has_scope(wedding_id,'bookings') OR step120_private.has_scope(wedding_id,'payments'))
 AND (booking_id IS NULL OR EXISTS(SELECT 1 FROM public.bookings b WHERE b.id=booking_id AND step120_private.read_quote(b.quote_id))));
CREATE POLICY step120_planning_delegates ON public.wedding_vendors FOR SELECT TO authenticated USING(
 step120_private.has_scope(wedding_id,'quotes') OR step120_private.has_scope(wedding_id,'bookings') OR step120_private.has_scope(wedding_id,'payments'));
CREATE POLICY step120_legacy_payment_cap ON public.wedding_vendor_payments AS RESTRICTIVE FOR ALL TO authenticated
 USING(EXISTS(SELECT 1 FROM public.wedding_vendors v WHERE v.id=wedding_vendor_id AND v.booking_id IS NULL AND step120_private.has_scope(v.wedding_id,'payments')))
 WITH CHECK(status='Pending' AND paid_date IS NULL AND EXISTS(SELECT 1 FROM public.wedding_vendors v WHERE v.id=wedding_vendor_id AND v.booking_id IS NULL AND step120_private.has_scope(v.wedding_id,'payments')));
CREATE POLICY step120_legacy_payment_read ON public.wedding_vendor_payments FOR SELECT TO authenticated USING(
 EXISTS(SELECT 1 FROM public.wedding_vendors v WHERE v.id=wedding_vendor_id AND v.booking_id IS NULL AND step120_private.has_scope(v.wedding_id,'payments')));

CREATE FUNCTION public.step120_quote_detail(p_quote uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF NOT step120_private.read_quote(p_quote) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 RETURN step120_private.quote_dto(p_quote);
END; $f$;
CREATE FUNCTION public.step120_booking_detail(p_booking uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF NOT step120_private.read_booking(p_booking) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 RETURN step120_private.booking_dto(p_booking);
END; $f$;
CREATE FUNCTION public.step120_quotes(p_wedding uuid DEFAULT NULL,p_limit integer DEFAULT 50,p_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required' USING ERRCODE='42501'; END IF;
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 OR p_offset IS NULL OR p_offset<0 THEN RAISE EXCEPTION 'invalid_page'; END IF;
 RETURN coalesce((SELECT jsonb_agg(step120_private.quote_dto(x.id) ORDER BY x.created_at DESC,x.id) FROM
 (SELECT q.id,q.created_at FROM public.quotes q WHERE (p_wedding IS NULL OR q.wedding_id=p_wedding) AND step120_private.read_quote(q.id) ORDER BY q.created_at DESC,q.id LIMIT p_limit OFFSET p_offset) x),'[]'::jsonb);
END; $f$;
CREATE FUNCTION public.step120_bookings(p_wedding uuid DEFAULT NULL,p_limit integer DEFAULT 50,p_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required' USING ERRCODE='42501'; END IF;
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 OR p_offset IS NULL OR p_offset<0 THEN RAISE EXCEPTION 'invalid_page'; END IF;
 RETURN coalesce((SELECT jsonb_agg(step120_private.booking_dto(x.id) ORDER BY x.created_at DESC,x.id) FROM
 (SELECT b.id,b.created_at FROM public.bookings b WHERE (p_wedding IS NULL OR b.wedding_id=p_wedding) AND step120_private.read_booking(b.id) ORDER BY b.created_at DESC,b.id LIMIT p_limit OFFSET p_offset) x),'[]'::jsonb);
END; $f$;
-- Explicit planner grants do not grant full wedding/task/private-note access.
CREATE FUNCTION public.step120_workspaces(p_limit integer DEFAULT 50,p_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required' USING ERRCODE='42501'; END IF;
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 OR p_offset IS NULL OR p_offset<0 THEN RAISE EXCEPTION 'invalid_page'; END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.id) FROM
 (SELECT w.id,w.couple_names,w.wedding_date,w.location,
 step120_private.has_scope(w.id,'quotes') AS can_manage_quotes,
 step120_private.has_scope(w.id,'bookings') AS can_manage_bookings,
 step120_private.has_scope(w.id,'payments') AS can_manage_payments
 FROM public.weddings w WHERE step120_private.has_scope(w.id,'quotes') OR step120_private.has_scope(w.id,'bookings') OR step120_private.has_scope(w.id,'payments')
 ORDER BY w.id LIMIT p_limit OFFSET p_offset) x),'[]'::jsonb);
END; $f$;
-- Existing read-only wedding members may see nonfinancial vendor summaries only.
CREATE FUNCTION public.step120_wedding_vendor_summary(p_wedding uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF auth.uid() IS NULL OR NOT (step120_private.has_scope(p_wedding,'quotes') OR step120_private.has_scope(p_wedding,'bookings') OR step120_private.has_scope(p_wedding,'payments') OR public.is_wedding_member(p_wedding)) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',v.id,'name',v.name,'category',v.category,'status',v.status,'ceremony',v.ceremony) ORDER BY v.name,v.id) FROM public.wedding_vendors v WHERE v.wedding_id=p_wedding),'[]'::jsonb);
END; $f$;

REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON public.quotes,public.quote_payments FROM PUBLIC,anon,authenticated;
REVOKE TRUNCATE ON public.wedding_vendors,public.wedding_vendor_payments FROM PUBLIC,anon,authenticated;
-- Existing manual planning/vendor CRUD and Storage/vendor/profile RLS remain in place.
REVOKE ALL ON public.wedding_commerce_grants,public.quote_revisions,public.bookings,public.booking_cancellations,
 public.booking_payment_entries,public.booking_payment_allocations,public.booking_payment_events,public.commerce_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.quotes,public.quote_payments,public.wedding_commerce_grants,public.quote_revisions,
 public.booking_cancellations,public.booking_payment_entries,public.booking_payment_allocations,public.booking_payment_events,public.commerce_events TO authenticated;
-- Booking-scope delegates may see contract terms, but cannot SELECT settlement
-- totals directly without payment scope. The checked DTO supplies finance fields.
GRANT SELECT(id,quote_id,revision_id,wedding_id,vendor_profile_id,buyer_owner_id,vendor_owner_id,event_date,
 agreed_amount,currency,status,version,created_at,updated_at) ON public.bookings TO authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA step120_private FROM PUBLIC,anon,authenticated;
REVOKE ALL ON SEQUENCE public.booking_payment_events_id_seq,public.commerce_events_id_seq FROM PUBLIC,anon,authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA step120_private FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION step120_private.has_scope(uuid,text),step120_private.owns_vendor(uuid),
 step120_private.quote_side(uuid,text),step120_private.booking_side(uuid,text),step120_private.read_quote(uuid),step120_private.read_booking(uuid)
 TO authenticated;
DO $rpc_grants$
DECLARE r record; reviewed_md5 text; actual_md5 text; exposed text[]; configured text;
BEGIN
 FOR r IN SELECT p.oid::regprocedure signature FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname LIKE 'step120_%'
 LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',r.signature);
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',r.signature);
 END LOOP;
END $rpc_grants$;
-- No global default-privilege changes, seed changes, Storage changes or wedding
-- membership/ownership-policy changes. New scoped policies prevent financial leaks.
-- Deployment verification and ordinary-session/concurrency tests are mandatory.
COMMIT;
