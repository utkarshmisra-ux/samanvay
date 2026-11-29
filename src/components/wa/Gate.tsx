
import { useEffect, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { Loader } from "./ui";

/**
 * Protects Samanvay routes by user role.
 *
 * Supports:
 * - Demo authentication
 * - Supabase authentication
 * - Authentication initialization/loading
 */
export function Gate({
  role,
  children,
}: {
  role: Role;
  children: ReactNode;
}) {
  const ready = useStore((s) => s.ready);
  const session = useStore((s) => s.session);
  const supabaseSession = useStore((s) => s.supabaseSession);
  const supabaseAuthReady = useStore((s) => s.supabaseAuthReady);

  const navigate = useNavigate();

  // Wait for both initialization processes to finish.
  const authReady = ready && supabaseAuthReady;

  // A stale demo session must not grant another role to a cloud user.
  const active = supabaseSession ?? session;
  const hasAccess = active?.role === role && (!supabaseSession || supabaseSession.emailConfirmed !== false);

  useEffect(() => {
    if (authReady && !hasAccess) {
      void navigate({
        to: active && (!supabaseSession || supabaseSession.emailConfirmed !== false)
          ? active.role === "couple" ? "/app" : active.role === "planner" ? "/planner" : "/vendor"
          : "/login",
        replace: true,
      });
    }
  }, [authReady, hasAccess, navigate, active, supabaseSession]);

  if (!authReady) {
    return <Loader />;
  }

  if (!hasAccess) {
    return <Loader />;
  }

  return <>{children}</>;
}
