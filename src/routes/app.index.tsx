import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/wa/Dashboard";

export const Route = createFileRoute("/app/")({
  head: () => ({
    meta: [
      { title: "Dashboard · Samanvay" },
      { name: "description", content: "Countdown, progress, alerts and next actions for your wedding." },
      { property: "og:title", content: "Dashboard · Samanvay" },
      { property: "og:description", content: "Countdown, progress, alerts and next actions for your wedding." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return <Dashboard />;
}
