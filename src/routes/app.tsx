
import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { loadCoupleWedding } from "@/lib/weddingLoader";
import { AppShell } from "@/components/wa/AppShell";
import { Gate } from "@/components/wa/Gate";
import { Loader } from "@/components/wa/ui";
import { WorkspaceCtx } from "@/components/wa/workspace";

export const Route = createFileRoute("/app")({
  component: CoupleLayout,
});

function CoupleLayout() {
  return (
    <Gate role="couple">
      <CoupleWorkspace />
    </Gate>
  );
}

function CoupleWorkspace() {
  const supabaseSession = useStore((s) => s.supabaseSession);
  const weddingId = useStore((s) => s.coupleWeddingId);
  const exists = useStore((s) =>
    s.weddings.some((w) => w.id === s.coupleWeddingId)
  );
  const loadCloudWedding = useStore((s) => s.loadCloudWedding);
  const navigate = useNavigate();

  const isCloudCouple = supabaseSession?.role === "couple";
  const demoNeedsOnboarding = !isCloudCouple && !exists;
  const [loading, setLoading] = useState(isCloudCouple);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isCloudCouple) {
      setLoading(false);
      setError(null);
      if (demoNeedsOnboarding) {
        navigate({ to: "/onboarding", replace: true });
      }
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    loadCoupleWedding()
      .then((data) => {
        if (cancelled || useStore.getState().supabaseSession !== supabaseSession) return;
        if (!data) {
          navigate({ to: "/onboarding", replace: true });
          return;
        }

        loadCloudWedding(data);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Unable to load wedding"
        );
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  },[isCloudCouple, demoNeedsOnboarding, supabaseSession, loadCloudWedding, navigate]);

  if (error) {
    return <div role="alert">Unable to load wedding: {error}</div>;
  }

  if (loading || !exists) return <Loader />;

  return (
    <WorkspaceCtx.Provider value={{ role: "couple", weddingId }}>
      <AppShell>
        <Outlet />
      </AppShell>
    </WorkspaceCtx.Provider>
  );
}
