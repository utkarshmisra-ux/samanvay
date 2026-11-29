import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import {
  completeEmailConfirmation,
  authenticatedDestination,
  readPendingSignup,
} from "@/lib/authConfirmation";
import { Button } from "@/components/ui/button";
import { ConfirmationResend } from "./ConfirmationResend";

export function EmailConfirmation() {
  const ready = useStore((s) => s.ready);
  const navigate = useNavigate();
  const [state, setState] = useState({
    message: "Verifying your email…",
    error: false,
    done: false,
  });
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    void completeEmailConfirmation()
      .then(async (result) => {
        if (cancelled) return;
        if (result.status === "signin") {
          setState({ message: "Email verified. Please sign in", error: false, done: true });
          return;
        }
        setState({ message: "Email verified successfully", error: false, done: true });
        toast.success("Email verified successfully");
        let to: Awaited<ReturnType<typeof authenticatedDestination>>;
        try {
          to = await authenticatedDestination(result.profile);
        } catch {
          if (!cancelled)
            setState({
              message:
                "Email verified successfully. Your workspace could not be loaded. Please sign in to continue or retry after checking your connection.",
              error: true,
              done: true,
            });
          return;
        }
        if (!cancelled && useStore.getState().supabaseSession?.id === result.profile.id)
          await navigate({ to, replace: true });
      })
      .catch(() => {
        if (!cancelled)
          setState({
            message:
              "This link could not be completed. It may be invalid, expired, already used, or opened with a different sign-in flow. If you already verified your email, sign in; otherwise request a new link.",
            error: true,
            done: true,
          });
      });
    return () => {
      cancelled = true;
    };
  }, [ready, navigate]);
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 p-6">
      <h1 className="text-3xl font-semibold">Email confirmation</h1>
      <p role={state.error ? "alert" : "status"}>{state.message}</p>
      {state.done && (
        <Button asChild>
          <Link to="/login">Sign in</Link>
        </Button>
      )}
      {state.error && <ConfirmationResend initialEmail={readPendingSignup()?.email ?? ""} />}
    </main>
  );
}
