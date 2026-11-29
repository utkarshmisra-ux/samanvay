export const STAGING_SUPABASE_URL = "https://nsazrpclkscyzicgmrif.supabase.co";

/** Fail closed before creating a client; never send traffic to another project. */
export function assertStagingConfig(url: string | undefined, publicKey: string | undefined) {
  if (url !== STAGING_SUPABASE_URL || !publicKey)
    throw new Error("Staging Supabase configuration is missing or targets another project.");
  if (publicKey.startsWith("sb_publishable_")) return;
  try {
    const parts = publicKey.split(".");
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (parts.length === 3 && payload.role === "anon" && payload.ref === "nsazrpclkscyzicgmrif")
      return;
  } catch { /* No credentials in configuration errors. */ }
  throw new Error("Use the staging public anon or publishable key; secret keys are not allowed.");
}
