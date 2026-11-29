import { createFileRoute } from "@tanstack/react-router";
import { Portfolio } from "@/components/wa/Portfolio";

export const Route = createFileRoute("/planner/")({
  head: () => ({
    meta: [
      { title: "Wedding portfolio · Samanvay" },
      { name: "description", content: "All your client weddings, risks and deadlines in one place." },
      { property: "og:title", content: "Wedding portfolio · Samanvay" },
      { property: "og:description", content: "All your client weddings, risks and deadlines in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return <Portfolio />;
}
