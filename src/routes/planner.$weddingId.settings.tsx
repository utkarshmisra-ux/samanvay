import { createFileRoute } from "@tanstack/react-router";
import { Settings } from "@/components/wa/Settings";

export const Route = createFileRoute("/planner/$weddingId/settings")({
  component: Settings,
});
