import { createFileRoute } from "@tanstack/react-router";
import { VendorOverview } from "@/components/wa/VendorPortal";

export const Route = createFileRoute("/vendor/")({
  head: () => ({
    meta: [
      { title: "Vendor overview · Samanvay Vendor" },
      { name: "description", content: "Upcoming bookings, quotation requests and outstanding payments for your wedding business." },
      { property: "og:title", content: "Vendor overview · Samanvay Vendor" },
      { property: "og:description", content: "Upcoming bookings, quotation requests and outstanding payments for your wedding business." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VendorOverview,
});
