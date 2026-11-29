import { createFileRoute } from "@tanstack/react-router";
import { Vendors } from "@/components/wa/Vendors";

export const Route = createFileRoute("/planner/$weddingId/vendors/")({
  head: () => ({
    meta: [
      { title: "Vendors · Samanvay" },
      { name: "description", content: "Vendor bookings, contacts and manually tracked payments." },
      { property: "og:title", content: "Vendors · Samanvay" },
      { property: "og:description", content: "Vendor bookings, contacts and manually tracked payments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return <Vendors />;
}
