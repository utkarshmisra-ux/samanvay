import { createFileRoute } from "@tanstack/react-router";
import { VendorProfileEditor } from "@/components/wa/VendorPortal";

export const Route = createFileRoute("/vendor/profile")({
  head: () => ({
    meta: [
      { title: "Business profile · Samanvay Vendor" },
      { name: "description", content: "Create your vendor profile and portfolio for Samanvay's vendor discovery." },
      { property: "og:title", content: "Business profile · Samanvay Vendor" },
      { property: "og:description", content: "Create your vendor profile and portfolio for Samanvay's vendor discovery." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VendorProfileEditor,
});
