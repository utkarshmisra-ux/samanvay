import { createFileRoute, Link, Outlet, useParams } from "@tanstack/react-router";
import { AppShell } from "@/components/wa/AppShell";
import { Gate } from "@/components/wa/Gate";
import { WorkspaceCtx } from "@/components/wa/workspace";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { loadPlannerWeddings } from "@/lib/weddingLoader";
import { Loader } from "@/components/wa/ui";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/planner")({
  component: PlannerLayout,
});

function PlannerLayout() {
  return (
    <Gate role="planner">
      <PlannerWorkspace />
    </Gate>
  );
}

function PlannerWorkspace() {
  const { weddingId } = useParams({ strict: false });
  const session = useStore((s) => s.supabaseSession);
  const hydrate = useStore((s) => s.loadPlannerWeddings);
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${session?.id ?? "demo"}:${weddingId ?? "portfolio"}:${attempt}`;
  const [result, setResult] = useState<{ key: string; error?: string } | null>(null);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    loadPlannerWeddings()
      .then((data) => {
        if (cancelled || useStore.getState().supabaseSession !== session) return;
        hydrate(data);
        setResult({ key: requestKey });
      })
      .catch((error) => {
        if (!cancelled)
          setResult({
            key: requestKey,
            error: error instanceof Error ? error.message : "Unable to load client weddings",
          });
      });
    return () => {
      cancelled = true;
    };
  }, [session, requestKey, hydrate]);

  if (session && result?.key !== requestKey) return <Loader />;
  if (session && result?.error)
    return (
      <div className="space-y-4 p-8">
        <p role="alert">Unable to load client weddings: {result.error}</p>
        <Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
        <Button asChild variant="outline">
          <Link to="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  return (
    <WorkspaceCtx.Provider value={{ role: "planner", weddingId: weddingId ?? null }}>
      <AppShell>
        <Outlet />
      </AppShell>
    </WorkspaceCtx.Provider>
  );
}
