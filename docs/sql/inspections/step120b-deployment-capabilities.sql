-- LOCAL PROPOSAL ONLY; NOT EXECUTED. Separate approval required even for SELECT.
-- Independently verify nsazrpclkscyzicgmrif in Dashboard/host first.
-- Run in the actual intended postgres session, not the read-only MCP inspector.
BEGIN READ ONLY;
SELECT current_user, session_user,
 current_setting('transaction_read_only') AS read_only,
 current_setting('server_version') AS server_version,
 current_setting('shared_preload_libraries',true) AS shared_preload_libraries,
 current_setting('session_preload_libraries',true) AS session_preload_libraries,
 current_setting('supautils.policy_grants',true) AS policy_grants,
 coalesce((nullif(current_setting('supautils.policy_grants',true),'')::jsonb -> current_user) ? 'storage.objects',false)
 AS declared_storage_policy_delegation,
 pg_get_userbyid((SELECT relowner FROM pg_class WHERE oid='storage.objects'::regclass)) AS storage_owner,
 pg_has_role(current_user,(SELECT relowner FROM pg_class WHERE oid='storage.objects'::regclass),'USAGE') AS native_storage_owner_authority,
 pg_has_role(current_user,(SELECT relowner FROM pg_class WHERE oid='auth.users'::regclass),'USAGE') AS native_auth_table_owner_authority,
 has_table_privilege(current_user,'auth.users','TRIGGER') AS required_auth_trigger,
 has_table_privilege(current_user,'auth.users','REFERENCES') AS required_auth_references,
 has_table_privilege(current_user,'auth.users','SELECT') AS required_empty_account_inspection,
 has_language_privilege(current_user,'sql','USAGE') AS required_sql_language_usage,
 has_language_privilege(current_user,'plpgsql','USAGE') AS required_plpgsql_usage;
-- Missing/hidden/unparseable setting means INCONCLUSIVE, never permission to SET it.
-- Declared delegation + loaded library evidence still require eventual approved
-- CREATE POLICY/postflight evidence. No DDL probe is part of this file.
COMMIT;
