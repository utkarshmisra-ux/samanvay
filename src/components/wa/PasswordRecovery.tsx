import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { beginPasswordRecovery, saveRecoveredPassword } from "@/lib/passwordRecovery";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "./ui";

export function PasswordRecovery() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    void beginPasswordRecovery().then(() => { if (active) setReady(true); })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : "Unable to verify reset link"); });
    return () => { active = false; };
  }, []);
  return (
    <div className="min-h-screen px-5 py-8">
      <Link to="/"><Logo /></Link>
      <div className="card-surface mx-auto mt-16 max-w-md p-6">
        <h1 className="text-3xl font-semibold">Reset your password</h1>
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
        {ready && <form className="mt-6 space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          if (saving) return;
          if (password !== confirm) { setError("Passwords don't match"); return; }
          setSaving(true); setError("");
          try {
            await saveRecoveredPassword(password);
            useStore.getState().setSupabaseSession(null);
            toast.success("Password updated. Sign in with your new password.");
            await navigate({ to: "/login", replace: true });
          } catch (e) { setError(e instanceof Error ? e.message : "Unable to reset password"); }
          finally { setSaving(false); }
        }}>
          <div><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          <div><Label htmlFor="confirm-password">Confirm password</Label><Input id="confirm-password" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
          <Button className="w-full" disabled={saving} type="submit">{saving ? "Saving…" : "Save password"}</Button>
        </form>}
        {!ready && !error && <p className="mt-4" role="status">Verifying reset link…</p>}
        <Button asChild variant="link" className="mt-4 px-0"><Link to="/login">Back to sign in</Link></Button>
      </div>
    </div>
  );
}
