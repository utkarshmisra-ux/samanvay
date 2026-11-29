-- PREPARED ONLY. Execute only after separately approved staging installation.
-- Use BYPASSRLS read-only inspection identity. All required_* booleans must be true.
BEGIN READ ONLY;

SELECT current_user AS inspector, current_setting('transaction_read_only') AS read_only, (SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user) AS required_bypassrls;

SELECT name, required_columns, (SELECT count(*) FROM pg_attribute WHERE attrelid=to_regclass('public.'||name) AND attnum>0 AND NOT attisdropped)=required_columns AS required_column_count, (SELECT pg_get_userbyid(relowner)='postgres' AND relrowsecurity AND NOT relforcerowsecurity FROM pg_class WHERE oid=to_regclass('public.'||name)) AS required_owner_rls FROM (VALUES ('chat_messages',8),('milestones',6),('profiles',4),('quote_payments',8),('quotes',15),('task_dependencies',3),('tasks',12),('vendor_calendar_events',6),('vendor_portfolio',6),('vendor_profiles',16),('wedding_members',4),('wedding_vendor_payments',8),('wedding_vendors',15),('weddings',15)) expected(name,required_columns);

SELECT (SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind IN ('r','p'))=14 AS required_14_tables, (SELECT count(*) FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid WHERE t.relnamespace='public'::regnamespace)=68 AS required_68_constraints, (SELECT count(*) FROM pg_index i JOIN pg_class t ON t.oid=i.indrelid WHERE t.relnamespace='public'::regnamespace)=35 AS required_35_indexes, NOT EXISTS(SELECT 1 FROM pg_index i JOIN pg_class t ON t.oid=i.indrelid WHERE t.relnamespace='public'::regnamespace AND (NOT i.indisvalid OR NOT i.indisready)) AS required_valid_ready_indexes, (SELECT count(*) FROM pg_policies WHERE schemaname='public')=48 AS required_48_public_policies, (SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND tablename='objects')=8 AS required_8_object_policies;

SELECT expected.schema,expected.name, count(p.oid)=1 AS required_one_function, bool_and(pg_get_userbyid(p.proowner)='postgres' AND md5(pg_get_functiondef(p.oid))=expected.hash) AS required_exact_function_owner_definition FROM (VALUES ('public','create_wedding_with_plan','011d82eabad307fecd270eff824fc88d'),('public','handle_new_user','572d8f72a904e6c79b1bea74da62eb60'),('public','is_wedding_member','ca1555416eb6af7c75672e0999a0c6ee'),('public','prevent_profile_role_change','11968bbe1c43edced88e3915f983bf7a'),('public','protect_quote_fields','139fc54d66565c0d026b4118150d0d97'),('public','protect_quote_payment_fields','dc09386083b00cb9c1e980ae33d8a714'),('public','protect_vendor_trust_fields','25833caa8374b9000d03c39e8fcc4461'),('public','protect_wedding_vendor_payment','9a4807ea53208f80c6ab275470eaf7e2'),('public','save_task_with_dependencies','9ff47749957a131627bc7efca1485ef4'),('public','step119_vendor_busy_dates','17cdab126d48259985528ef9754aa0e7'),('public','step119_vendor_catalog','890f52761b689fa3eb03a45f08298a58'),('public','validate_quote_transition','c56dbef46d1904abe9b53db1faa05c27'),('step119_vendor_security','is_vendor_actor','4af7783c546d602c819fe776058fc5f4'),('step119_vendor_security','owns_portfolio_object','123f411c49927bef2ebed7e79c4fe1ce'),('step119_vendor_security','owns_real_vendor','50804721d2660d7c65218ffab45b12ed')) expected(schema,name,hash) LEFT JOIN pg_namespace n ON n.nspname=expected.schema LEFT JOIN pg_proc p ON p.pronamespace=n.oid AND p.proname=expected.name GROUP BY expected.schema,expected.name ORDER BY 1,2;

SELECT 'chat_messages' AS table_name, count(*)=0 AS required_empty FROM public."chat_messages"
UNION ALL
SELECT 'milestones' AS table_name, count(*)=0 AS required_empty FROM public."milestones"
UNION ALL
SELECT 'profiles' AS table_name, count(*)=0 AS required_empty FROM public."profiles"
UNION ALL
SELECT 'quote_payments' AS table_name, count(*)=0 AS required_empty FROM public."quote_payments"
UNION ALL
SELECT 'quotes' AS table_name, count(*)=0 AS required_empty FROM public."quotes"
UNION ALL
SELECT 'task_dependencies' AS table_name, count(*)=0 AS required_empty FROM public."task_dependencies"
UNION ALL
SELECT 'tasks' AS table_name, count(*)=0 AS required_empty FROM public."tasks"
UNION ALL
SELECT 'vendor_calendar_events' AS table_name, count(*)=0 AS required_empty FROM public."vendor_calendar_events"
UNION ALL
SELECT 'vendor_portfolio' AS table_name, count(*)=0 AS required_empty FROM public."vendor_portfolio"
UNION ALL
SELECT 'vendor_profiles' AS table_name, count(*)=0 AS required_empty FROM public."vendor_profiles"
UNION ALL
SELECT 'wedding_members' AS table_name, count(*)=0 AS required_empty FROM public."wedding_members"
UNION ALL
SELECT 'wedding_vendor_payments' AS table_name, count(*)=0 AS required_empty FROM public."wedding_vendor_payments"
UNION ALL
SELECT 'wedding_vendors' AS table_name, count(*)=0 AS required_empty FROM public."wedding_vendors"
UNION ALL
SELECT 'weddings' AS table_name, count(*)=0 AS required_empty FROM public."weddings";

SELECT NOT EXISTS(SELECT 1 FROM auth.users) AS required_no_auth_accounts, NOT EXISTS(SELECT 1 FROM storage.objects) AS required_no_storage_objects, to_regnamespace('step120_private') IS NULL AS required_no_step120_schema;

SELECT id,public,file_size_limit,allowed_mime_types FROM storage.buckets;
-- Before bucket provisioning: zero rows. After: only vendor-portfolios, public=true,
-- 5242880 bytes and exactly image/jpeg,image/png,image/webp; no object rows.

SELECT rolname AS role,c.relname AS table_name,has_table_privilege(rolname,c.oid,'TRUNCATE') AS observed_truncate FROM pg_roles CROSS JOIN pg_class c WHERE rolname IN ('anon','authenticated') AND c.relnamespace='public'::regnamespace AND c.relkind='r' ORDER BY rolname,c.relname;
-- Baseline expected: true on eleven legacy tables, false on three vendor tables.
-- This records known source debt; 004 is a later, separately approved change.

COMMIT;
