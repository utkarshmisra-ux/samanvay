import { createFileRoute } from "@tanstack/react-router";
import { Tasks } from "@/components/wa/Tasks";

export const Route = createFileRoute("/planner/$weddingId/tasks")({
  head: () => ({
    meta: [
      { title: "Tasks · Samanvay" },
      { name: "description", content: "Search, filter and manage wedding tasks and their dependencies." },
      { property: "og:title", content: "Tasks · Samanvay" },
      { property: "og:description", content: "Search, filter and manage wedding tasks and their dependencies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return <Tasks />;
}
