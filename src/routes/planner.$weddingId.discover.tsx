import { createFileRoute } from "@tanstack/react-router";
import { Discover } from "@/components/wa/Discover";

export const Route = createFileRoute("/planner/$weddingId/discover")({
  head: () => ({
    meta: [
      { title: "Discover Vendors · Samanvay" },
      { name: "description", content: "Compare Indian wedding vendors by experience, portfolio and availability, and request quotes." },
      { property: "og:title", content: "Discover Vendors · Samanvay" },
      { property: "og:description", content: "Compare Indian wedding vendors by experience, portfolio and availability, and request quotes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Discover,
});
