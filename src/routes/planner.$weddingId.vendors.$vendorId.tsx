import { createFileRoute } from "@tanstack/react-router";
import { VendorDetail } from "@/components/wa/VendorDetail";

export const Route = createFileRoute("/planner/$weddingId/vendors/$vendorId")({
  head: () => ({
    meta: [
      { title: "Vendor · Samanvay" },
      { name: "description", content: "Vendor details, payments, notes and documents." },
      { property: "og:title", content: "Vendor · Samanvay" },
      { property: "og:description", content: "Vendor details, payments, notes and documents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  const { vendorId } = Route.useParams();
  return <VendorDetail vendorId={vendorId} />;
}
