import { createFileRoute } from "@tanstack/react-router";
import { Alerts } from "@/components/wa/Alerts";

export const Route = createFileRoute("/planner/$weddingId/alerts")({
  head: () => ({
    meta: [
      { title: "Smart alerts · Samanvay" },
      { name: "description", content: "Overdue, upcoming, blocked and vendor-risk alerts calculated from your plan." },
      { property: "og:title", content: "Smart alerts · Samanvay" },
      { property: "og:description", content: "Overdue, upcoming, blocked and vendor-risk alerts calculated from your plan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return <Alerts />;
}
