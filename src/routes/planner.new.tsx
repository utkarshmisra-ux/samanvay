import { createFileRoute } from "@tanstack/react-router";
import { Onboarding } from "@/components/wa/Onboarding";

export const Route = createFileRoute("/planner/new")({
  head: () => ({
    meta: [
      { title: "New client wedding · Samanvay" },
      { name: "description", content: "Create a client wedding and generate its plan." },
      { property: "og:title", content: "New client wedding · Samanvay" },
      { property: "og:description", content: "Create a client wedding and generate its plan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return <Onboarding mode="planner" />;
}
