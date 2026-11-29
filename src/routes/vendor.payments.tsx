import { createFileRoute } from "@tanstack/react-router";
import { VendorPayments } from "@/components/wa/VendorPortal";

export const Route = createFileRoute("/vendor/payments")({
  head: () => ({
    meta: [
      { title: "Payments · Samanvay Vendor" },
      { name: "description", content: "Track agreed amounts, payments received and pending balances." },
      { property: "og:title", content: "Payments · Samanvay Vendor" },
      { property: "og:description", content: "Track agreed amounts, payments received and pending balances." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VendorPayments,
});
