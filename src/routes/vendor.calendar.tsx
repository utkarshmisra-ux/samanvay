import { createFileRoute } from "@tanstack/react-router";
import { VendorCalendar } from "@/components/wa/VendorPortal";

export const Route = createFileRoute("/vendor/calendar")({
  head: () => ({
    meta: [
      { title: "Calendar · Samanvay Vendor" },
      { name: "description", content: "Manage booked, blocked and available dates." },
      { property: "og:title", content: "Calendar · Samanvay Vendor" },
      { property: "og:description", content: "Manage booked, blocked and available dates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VendorCalendar,
});
