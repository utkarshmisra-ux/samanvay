import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { Briefcase } from "lucide-react";
import { useStore } from "@/lib/store";
import { EmptyState } from "@/components/wa/ui";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/planner/$weddingId")({
  component: WeddingWorkspace,
});

function WeddingWorkspace() {
  const { weddingId } = Route.useParams();
  const exists = useStore((s) => s.weddings.some((w) => w.id === weddingId && w.owner === "planner"));
  if (!exists)
    return <EmptyState icon={Briefcase} title="Wedding not found" body="This wedding is unavailable or you do not have access." action={<Button asChild><Link to="/planner">Back to portfolio</Link></Button>} />;
  return <Outlet key={weddingId} />;
}
