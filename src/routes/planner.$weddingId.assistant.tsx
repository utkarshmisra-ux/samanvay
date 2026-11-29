import { createFileRoute } from "@tanstack/react-router";
import { Assistant } from "@/components/wa/Assistant";

export const Route = createFileRoute("/planner/$weddingId/assistant")({
  head: () => ({
    meta: [
      { title: "Samanvay Assistant · Samanvay" },
      { name: "description", content: "Ask the demo assistant about deadlines, risks and dependencies." },
      { property: "og:title", content: "Samanvay Assistant · Samanvay" },
      { property: "og:description", content: "Ask the demo assistant about deadlines, risks and dependencies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return <Assistant />;
}
