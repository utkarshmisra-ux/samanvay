import { createFileRoute } from "@tanstack/react-router";
import { Settings } from "@/components/wa/Settings";

export const Route = createFileRoute("/app/settings")({
  head: () => ({
    meta: [
      { title: "Settings · Samanvay" },
      { name: "description", content: "Profile, wedding details and demo controls." },
      { property: "og:title", content: "Settings · Samanvay" },
      { property: "og:description", content: "Profile, wedding details and demo controls." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return <Settings />;
}
