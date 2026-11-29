import { createFileRoute } from "@tanstack/react-router";
import { Timeline } from "@/components/wa/Timeline";

export const Route = createFileRoute("/planner/$weddingId/timeline")({
  head: () => ({
    meta: [
      { title: "Timeline · Samanvay" },
      { name: "description", content: "Milestones and tasks laid out from today to the big day." },
      { property: "og:title", content: "Timeline · Samanvay" },
      { property: "og:description", content: "Milestones and tasks laid out from today to the big day." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return <Timeline />;
}
