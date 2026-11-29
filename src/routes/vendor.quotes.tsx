import { createFileRoute } from "@tanstack/react-router";
import { VendorQuotes } from "@/components/wa/VendorPortal";

export const Route = createFileRoute("/vendor/quotes")({
  head: () => ({
    meta: [
      { title: "Quotations · Samanvay Vendor" },
      { name: "description", content: "Review requests from couples and planners and send quotations." },
      { property: "og:title", content: "Quotations · Samanvay Vendor" },
      { property: "og:description", content: "Review requests from couples and planners and send quotations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VendorQuotes,
});
