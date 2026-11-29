import { supabase } from "./supabase";
import type { Role } from "./types";
import { confirmationRedirectUrl } from "./authRedirect";

/** Requested role is signup metadata, never an authorization source. The existing
 * database provisioning trigger must create the profile; we do not upsert roles. */
export async function signUpWithSupabase(input: {
  name: string;
  email: string;
  password: string;
  role: Role;
}) {
  if (!supabase) throw new Error("Supabase is not configured");
  if (!["couple", "planner", "vendor"].includes(input.role)) {
    throw new Error("Invalid account type");
  }
  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: { full_name: input.name.trim(), role: input.role },
      emailRedirectTo: confirmationRedirectUrl(),
    },
  });
  if (error) throw error;
  return data;
}

export async function signInWithSupabase(email: string, password: string) {
  if (!supabase) {
    throw new Error("Supabase is not configured");
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) throw error;

  return data;
}

export async function signOutFromSupabase() {
  if (!supabase) {
    throw new Error("Supabase is not configured");
  }

  const { error } = await supabase.auth.signOut();

  if (error) throw error;
}

export async function getAuthenticatedProfile() {
  if (!supabase) {
    throw new Error("Supabase is not configured");
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!userData.user) {
    throw new Error("No authenticated user");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", userData.user.id)
    .single();

  if (profileError) throw profileError;
  if (!profile || !["couple", "planner", "vendor"].includes(profile.role)) {
    throw new Error("Your account profile is unavailable or has an invalid role");
  }

  return {
    id: profile.id as string,
    email: userData.user.email ?? "",
    name: profile.full_name as string,
    role: profile.role as "couple" | "planner" | "vendor",
    emailConfirmed: !!userData.user.email_confirmed_at,
  };
}

export async function resendSignupConfirmation(email: string) {
  if (!supabase) throw new Error("Supabase is not configured");
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: email.trim(),
    options: { emailRedirectTo: confirmationRedirectUrl() },
  });
  if (error) throw error;
}

export async function restoreSupabaseSession() {
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;
  if (!data.session) return null;

  return getAuthenticatedProfile();
}

export async function requestPasswordReset(email: string) {
  if (!supabase) throw new Error("Supabase is not configured");
  if (typeof window === "undefined") throw new Error("Request a reset from your browser");
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: new URL("/auth/reset-password", window.location.origin).href,
  });
  if (error) throw error;
}
