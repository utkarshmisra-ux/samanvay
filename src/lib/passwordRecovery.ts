import { supabase } from "./supabase";
import { captureConfirmationRedirect, clearConfirmationCredentials } from "./authRedirect";

let initialization: Promise<string> | undefined;
let recoveryUserId: string | undefined;

export function beginPasswordRecovery() {
  return initialization ??= (async () => {
    if (!supabase) throw new Error("Authentication is not configured");
    const redirect = captureConfirmationRedirect();
    try {
      if (redirect?.error || redirect?.type !== "recovery" || (!redirect.implicit && !redirect.tokenHash))
        throw new Error("Open the password reset link from your email. If it expired, request a new link.");
      const { error } = await supabase.auth.initialize();
      if (error) throw new Error("This reset link is invalid or expired. Request a new link.");
      if (redirect.tokenHash) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: redirect.tokenHash, type: "recovery" });
        if (error) throw new Error("This reset link is invalid or expired. Request a new link.");
      }
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || !data.user) throw new Error("This reset link is invalid or expired. Request a new link.");
      recoveryUserId = data.user.id;
      return recoveryUserId;
    } finally { clearConfirmationCredentials(); }
  })();
}

export async function saveRecoveredPassword(password: string) {
  if (!supabase || !recoveryUserId) throw new Error("Open a valid password reset link first");
  if (password.length < 8) throw new Error("Use at least 8 characters");
  const { data, error } = await supabase.auth.getUser();
  if (error || data.user?.id !== recoveryUserId)
    throw new Error("Your session changed. Request a new password reset link.");
  const { error: updateError } = await supabase.auth.updateUser({ password });
  if (updateError) throw updateError;
  recoveryUserId = undefined;
  const { error: signoutError } = await supabase.auth.signOut({ scope: "local" });
  if (signoutError) throw new Error("Password updated. Sign out and sign in with your new password.");
}
