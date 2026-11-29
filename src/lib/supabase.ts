import { createClient } from "@supabase/supabase-js";
import { captureConfirmationRedirect } from "./authRedirect";
import { assertStagingConfig } from "./stagingConfig";

captureConfirmationRedirect();

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (supabaseUrl || supabaseAnonKey) assertStagingConfig(supabaseUrl, supabaseAnonKey);

export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        auth: { flowType: "implicit", detectSessionInUrl: true },
      })
    : null;

export const isSupabaseConfigured = supabase !== null;
