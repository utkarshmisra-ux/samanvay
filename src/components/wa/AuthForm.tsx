import {
  authenticatedDestination,
  readPendingSignup,
  rememberPendingSignup,
  type PendingSignup,
} from "@/lib/authConfirmation";
import { ConfirmationResend } from "./ConfirmationResend";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Briefcase, Eye, EyeOff, Heart, Loader2, Store } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { DEMO_USERS } from "@/lib/seed";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "./ui";
import hero from "@/assets/hero.svg";
import {
  signInWithSupabase,
  signUpWithSupabase,
  getAuthenticatedProfile,
  signOutFromSupabase,
  requestPasswordReset,
} from "@/lib/auth";

export function AuthForm({ mode, initialRole }: { mode: "login" | "signup"; initialRole?: Role }) {
  const navigate = useNavigate();
  const ready = useStore((s) => s.ready);
  const [role, setRole] = useState<Role>(initialRole ?? "couple");
  const [f, setF] = useState({ name: "", email: "", password: "", confirm: "" });
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const cloud = useStore((s) => s.supabaseSession);
  const [pending, setPending] = useState<PendingSignup | null>(null);
  const [verifiedPending, setVerifiedPending] = useState(false);
  const [confirmationError, setConfirmationError] = useState("");
  const [confirmationRetry, setConfirmationRetry] = useState(0);
  useEffect(() => {
    if (mode === "signup" && isSupabaseConfigured) setPending(readPendingSignup());
  }, [mode]);
  useEffect(() => {
    if (
      !pending ||
      !cloud?.emailConfirmed ||
      cloud.email.toLowerCase() !== pending.email.toLowerCase() ||
      !pending.userId ||
      cloud.id !== pending.userId
    )
      return;
    if (cloud.role !== pending.role) {
      setConfirmationError(
        "Your account type does not match the signup request. Please sign in; contact support if this continues.",
      );
      return;
    }
    let cancelled = false;
    setVerifiedPending(true);
    setConfirmationError("");
    toast.success("Email verified successfully");
    void authenticatedDestination(cloud)
      .then((to) => {
        if (!cancelled && useStore.getState().supabaseSession === cloud) {
          rememberPendingSignup(null);
          return navigate({ to, replace: true });
        }
      })
      .catch(() => {
        if (!cancelled)
          setConfirmationError(
            "Email verified, but your workspace could not be loaded. Retry or sign in to continue.",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [pending, cloud, navigate, confirmationRetry]);
  const [forgot, setForgot] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [resetEmail, setResetEmail] = useState("");

  const after = (r: Role) => {
    const s = useStore.getState();
    if (r === "planner") navigate({ to: "/planner" });
    else if (r === "vendor")
      navigate({
        to: s.vendorProfiles.some((p) => p.ownerEmail === s.session?.email)
          ? "/vendor"
          : "/vendor/profile",
      });
    else navigate({ to: s.coupleWeddingId ? "/app" : "/onboarding" });
  };

  const openCloudWorkspace = async (
    profile: Awaited<ReturnType<typeof getAuthenticatedProfile>>,
  ) => {
    useStore.getState().setSupabaseSession(profile);
    const session = useStore.getState().supabaseSession;
    if (!session || session.id !== profile.id) throw new Error("Your session changed. Please sign in again.");
    const to = await authenticatedDestination(profile);
    if (useStore.getState().supabaseSession === session) await navigate({ to });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const er: Record<string, string> = {};
    if (mode === "signup" && !f.name.trim()) er.name = "Enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) er.email = "Enter a valid email";
    if (f.password.length < 6) er.password = "At least 6 characters";
    if (mode === "signup" && f.confirm !== f.password) er.confirm = "Passwords don't match";
    setErrors(er);
    setFormError("");

    if (Object.keys(er).length || !ready) return;
    setLoading(true);

    try {
      if (!isSupabaseConfigured) {
        const store = useStore.getState();
        const local =
          mode === "signup"
            ? store.signup({
                name: f.name.trim(),
                email: f.email.trim(),
                password: f.password,
                role,
              })
            : store.login(f.email.trim(), f.password);
        if (!local) {
          setFormError(
            mode === "signup"
              ? "A local demo account with this email already exists."
              : "Invalid demo email or password.",
          );
          return;
        }
        toast.success(mode === "signup" ? "Demo account created" : "Signed in (demo)");
        after(local.role);
        return;
      }

      if (mode === "signup") {
        const data = await signUpWithSupabase({
          name: f.name,
          email: f.email,
          password: f.password,
          role,
        });
        // Confirmation-required responses never grant access using an older session.
        if (!data.session) {
          const next = {
            email: f.email.trim(),
            userId: data.user?.id,
            role,
            createdAt: Date.now(),
          };
          rememberPendingSignup(next);
          setPending(next);
          setF((value) => ({ ...value, password: "", confirm: "" }));
          return;
        }
        if (!data.user || data.session.user.id !== data.user.id) {
          throw new Error("Unable to verify the new account session. Please sign in.");
        }
        // Drop the previous workspace if signUp replaced the SDK session.
        useStore.getState().setSupabaseSession(null);
        let profile: Awaited<ReturnType<typeof getAuthenticatedProfile>>;
        try {
          profile = await getAuthenticatedProfile();
        } catch {
          throw new Error(
            "Your account was registered, but its profile could not be loaded. Please sign in; if this continues, the signup profile trigger needs inspection.",
          );
        }
        if (profile.id !== data.user.id || profile.role !== role) {
          throw new Error(
            "Your account was registered, but its profile does not match the requested account type. The signup profile trigger needs inspection before continuing.",
          );
        }
        await openCloudWorkspace(profile);
        toast.success("Account created");
        return;
      }

      await signInWithSupabase(f.email, f.password);
      const profile = await getAuthenticatedProfile();
      await openCloudWorkspace(profile);
      toast.success("Welcome " + (profile.name || profile.email) + "!");
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unable to authenticate. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const demo = async (i: number) => {
    if (loading) return;
    setLoading(true);
    try {
      if (useStore.getState().supabaseSession) {
        await signOutFromSupabase();
        useStore.getState().setSupabaseSession(null);
      }
      const u = DEMO_USERS[i];
      const s = useStore.getState().login(u.email, u.password);
      if (s) {
        toast.success(`Signed in as ${s.name} (demo)`);
        after(s.role);
      } else toast.error("Could not open the demo account. Please refresh and try again.");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Unable to open demo account");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden lg:block">
        <img
          src={hero}
          alt="Mandap decorated with jasmine and marigold at sunset"
          className="absolute inset-0 size-full object-cover"
          width={1280}
          height={1536}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/70 via-foreground/10 to-transparent" />
        <p className="absolute bottom-10 left-10 right-10 font-display text-4xl font-semibold text-primary-foreground">
          From wedding planning chaos to one intelligent, organised timeline.
        </p>
      </div>
      <div className="flex flex-col px-5 py-6 sm:px-10 sm:py-8">
        <Link to="/">
          <Logo />
        </Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          {pending && mode === "signup" ? (
            <div className="space-y-5" role="status">
              <h1 className="text-3xl font-semibold">
                {verifiedPending
                  ? "Email verified successfully"
                  : "Check your email to verify your account"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {verifiedPending
                  ? "Opening your workspace…"
                  : `Open the confirmation link sent to ${pending.email}. You can keep this tab open. If you verified in another browser or device, return here and sign in.`}
              </p>
              {confirmationError && (
                <p role="alert">
                  {confirmationError}
                  <Button variant="outline" onClick={() => setConfirmationRetry((n) => n + 1)}>
                    Retry
                  </Button>
                </p>
              )}
              {!verifiedPending && <ConfirmationResend initialEmail={pending.email} readOnly />}
              <Button asChild>
                <Link to="/login">Sign in</Link>
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  rememberPendingSignup(null);
                  setPending(null);
                  setVerifiedPending(false);
                  setConfirmationError("");
                }}
              >
                Use a different email
              </Button>
            </div>
          ) : forgot ? (
            <div className="fade-up">
              <h1 className="text-4xl font-semibold">Reset your password</h1>
              {forgotSent ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  {isSupabaseConfigured
                    ? "If an account exists for that email, a password reset link has been sent. Open it to choose a new password."
                    : "Use a demo account below — password is demo1234."}
                </p>
              ) : (
                <form
                  className="mt-6 space-y-4"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (loading) return;
                    setLoading(true);
                    setFormError("");
                    try {
                      if (isSupabaseConfigured) await requestPasswordReset(resetEmail);
                      setForgotSent(true);
                    } catch (error) {
                      setFormError(error instanceof Error ? error.message : "Unable to send reset email");
                    } finally { setLoading(false); }
                  }}
                >
                  <div>
                    <Label htmlFor="fe">Email</Label>
                    <Input id="fe" type="email" required className="mt-1.5" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} />
                  </div>
                  {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
                  <Button className="w-full" type="submit" disabled={loading}>
                    Send reset link
                  </Button>
                </form>
              )}
              <Button
                variant="link"
                className="mt-4 px-0"
                onClick={() => {
                  setForgot(false);
                  setForgotSent(false);
                }}
              >
                Back to sign in
              </Button>
            </div>
          ) : (
            <div className="fade-up">
              <h1 className="text-4xl font-semibold">
                {mode === "login" ? "Welcome back" : "Create your account"}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {mode === "login" ? (
                  <>
                    New here?{" "}
                    <Link to="/signup" className="font-medium text-primary hover:underline">
                      Sign up
                    </Link>
                  </>
                ) : (
                  <>
                    Already have an account?{" "}
                    <Link to="/login" className="font-medium text-primary hover:underline">
                      Log in
                    </Link>
                  </>
                )}
              </p>

              {mode === "signup" && initialRole === "vendor" && (
                <p className="mt-6 flex items-center gap-2 rounded-xl border border-primary bg-primary-soft p-3 text-sm font-medium text-primary">
                  <Store className="size-4 shrink-0" />
                  Signing up as a Wedding Vendor
                </p>
              )}
              {mode === "signup" && initialRole !== "vendor" && (
                <div className="mt-6 grid grid-cols-2 gap-2" role="radiogroup" aria-label="I am a">
                  {(
                    [
                      ["couple", "Couple", Heart],
                      ["planner", "Wedding Planner", Briefcase],
                    ] as const
                  ).map(([r, label, Icon]) => (
                    <button
                      key={r}
                      type="button"
                      role="radio"
                      aria-checked={role === r}
                      onClick={() => setRole(r)}
                      className={cn(
                        "flex min-w-0 items-center gap-2 rounded-xl border px-3 py-3 text-left text-sm font-medium transition-colors",
                        role === r
                          ? "border-primary bg-primary-soft text-primary"
                          : "hover:bg-muted",
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              )}

              {!isSupabaseConfigured && (
                <p className="mt-4 text-sm text-muted-foreground">
                  Local demo mode: accounts stay in this browser.
                </p>
              )}
              <form className="mt-6 space-y-4" onSubmit={submit} noValidate>
                {mode === "signup" && (
                  <F id="n" label="Full name" err={errors.name}>
                    <Input
                      id="n"
                      value={f.name}
                      onChange={(e) => setF({ ...f, name: e.target.value })}
                      autoComplete="name"
                    />
                  </F>
                )}
                <F id="e" label="Email" err={errors.email}>
                  <Input
                    id="e"
                    type="email"
                    value={f.email}
                    onChange={(e) => setF({ ...f, email: e.target.value })}
                    autoComplete="email"
                  />
                </F>
                <F id="p" label="Password" err={errors.password}>
                  <div className="relative">
                    <Input
                      id="p"
                      type={show ? "text" : "password"}
                      value={f.password}
                      onChange={(e) => setF({ ...f, password: e.target.value })}
                      className="pr-10"
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                    />
                    <button
                      type="button"
                      onClick={() => setShow((s) => !s)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground"
                      aria-label={show ? "Hide password" : "Show password"}
                    >
                      {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </F>
                {mode === "signup" && (
                  <F id="c" label="Confirm password" err={errors.confirm}>
                    <Input
                      id="c"
                      type={show ? "text" : "password"}
                      value={f.confirm}
                      onChange={(e) => setF({ ...f, confirm: e.target.value })}
                    />
                  </F>
                )}
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() => setForgot(true)}
                    className="text-sm text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
                {formError && (
                  <p
                    className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive"
                    role="alert"
                  >
                    {formError}
                  </p>
                )}
                <Button className="w-full" size="lg" type="submit" disabled={loading}>
                  {loading && <Loader2 className="size-4 animate-spin" />}
                  {mode === "login" ? "Log in" : "Create account"}
                </Button>
              </form>
            </div>
          )}

          <div className="mt-8 rounded-xl border border-dashed p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Try a demo account
            </p>
            <div className="mt-3 grid gap-3">
              {DEMO_USERS.map((u, i) => (
                <div
                  key={u.email}
                  className="flex flex-col gap-2 rounded-lg border bg-card p-3 sm:flex-row sm:items-center sm:gap-4"
                >
                  <Button
                    className="w-full shrink-0 sm:w-auto"
                    variant="outline"
                    disabled={loading}
                    onClick={() => {
                      void demo(i);
                    }}
                  >
                    {u.role === "couple" ? (
                      <Heart className="size-4" />
                    ) : u.role === "vendor" ? (
                      <Store className="size-4" />
                    ) : (
                      <Briefcase className="size-4" />
                    )}
                    {u.role === "couple" ? "Couple" : u.role === "vendor" ? "Vendor" : "Planner"} ·{" "}
                    {u.name.split(" ")[0]}
                  </Button>
                  <p className="min-w-0 flex-1 break-words text-xs text-muted-foreground">
                    {u.email}
                    <br />
                    Password: <b>{u.password}</b>
                  </p>
                  {mode === "login" && !forgot && (
                    <button
                      type="button"
                      className="self-start text-xs font-medium text-primary hover:underline sm:self-center"
                      onClick={() => {
                        setF({ ...f, email: u.email, password: u.password });
                        setErrors({});
                        setFormError("");
                      }}
                    >
                      Fill the form
                    </button>
                  )}
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Demo accounts use local browser data. Regular accounts use Supabase when configured.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function F({
  id,
  label,
  err,
  children,
}: {
  id: string;
  label: string;
  err?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="mt-1.5">{children}</div>
      {err && <p className="mt-1 text-xs text-destructive">{err}</p>}
    </div>
  );
}
