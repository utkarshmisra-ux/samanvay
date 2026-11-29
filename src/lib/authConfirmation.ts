import { supabase } from "./supabase";
import { captureConfirmationRedirect, clearConfirmationCredentials } from "./authRedirect";
import { refreshAuthSession } from "./authSession";
import { loadOwnVendor } from "./vendorService";
import type { Role } from "./types";

type CloudProfile = NonNullable<Awaited<ReturnType<typeof refreshAuthSession>>>;
export type ConfirmationResult =
  { status: "verified"; profile: CloudProfile } | { status: "signin" };
let completion: Promise<ConfirmationResult> | undefined;

export async function authenticatedDestination(profile: { id: string; role: Role }) {
  if (profile.role === "planner") return "/planner" as const;
  if (profile.role === "couple") return "/app" as const;
  return (await loadOwnVendor(profile.id)) ? ("/vendor" as const) : ("/vendor/profile" as const);
}

/** SDK owns implicit token ingestion. Custom token-hash templates are verified once. */
export function completeEmailConfirmation(): Promise<ConfirmationResult> {
  return (completion ??= (async () => {
    if (!supabase) throw new Error("Authentication is not configured. Please contact support.");
    const redirect = captureConfirmationRedirect();
    try {
      const { error } = await supabase.auth.initialize();
      if (redirect?.error || error)
        throw new Error(
          "This confirmation link is invalid or expired. Request a new email or sign in if you already verified your account.",
        );
      if (redirect?.code)
        throw new Error(
          "This link uses a different sign-in flow. Request a new confirmation email and open the newest link.",
        );
      if (redirect?.implicit && redirect.type && redirect.type !== "signup")
        throw new Error(
          "This is not a signup confirmation link. Please sign in or request a new signup email.",
        );
      let acknowledged = false;
      let expectedUserId: string | undefined;
      if (redirect?.tokenHash) {
        if (redirect.type !== "email" && redirect.type !== "signup")
          throw new Error(
            "This is not a signup confirmation link. Request a new confirmation email.",
          );
        const { data, error: verificationError } = await supabase.auth.verifyOtp({
          token_hash: redirect.tokenHash,
          type: redirect.type,
        });
        if (verificationError)
          throw new Error(
            "This confirmation link is invalid or expired. Request a new email or sign in if you already verified your account.",
          );
        acknowledged = true;
        expectedUserId = data.user?.id;
      } else if (redirect?.implicit) {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        expectedUserId = data.session?.user.id;
      }
      const profile = await refreshAuthSession();
      if (
        profile?.emailConfirmed &&
        profile.id === expectedUserId &&
        (redirect?.implicit || redirect?.tokenHash)
      )
        return { status: "verified", profile };
      if (acknowledged && !profile) return { status: "signin" };
      throw new Error(
        "We couldn't confirm your email in this browser. If you already verified it, please sign in. Otherwise request a new confirmation email.",
      );
    } finally {
      clearConfirmationCredentials();
    }
  })());
}

export interface PendingSignup {
  email: string;
  userId?: string;
  role: Role;
  createdAt: number;
}
const PENDING_KEY = "samanvay-pending-signup";
export function readPendingSignup(): PendingSignup | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? "null");
    if (
      value &&
      typeof value.email === "string" &&
      ["couple", "planner", "vendor"].includes(value.role) &&
      typeof value.createdAt === "number" &&
      Date.now() - value.createdAt < 24 * 60 * 60 * 1000
    )
      return value;
  } catch {
    /* Storage may be unavailable; the current-page state still works. */
  }
  return null;
}
export function rememberPendingSignup(value: PendingSignup | null) {
  try {
    if (value) sessionStorage.setItem(PENDING_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* Do not block signup when tab storage is unavailable. */
  }
}
