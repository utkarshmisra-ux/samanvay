import { createFileRoute } from "@tanstack/react-router";
import { Onboarding } from "@/components/wa/Onboarding";
import { Gate } from "@/components/wa/Gate";
import { Logo } from "@/components/wa/ui";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { title: "Plan your wedding · Samanvay" },
      { name: "description", content: "Tell us about your wedding and get a personalised plan." },
      { property: "og:title", content: "Plan your wedding · Samanvay" },
      { property: "og:description", content: "Tell us about your wedding and get a personalised plan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <Gate role="couple">
      <div className="min-h-screen px-4 py-8 md:py-12"><div className="mx-auto mb-8 max-w-3xl"><Logo /></div><Onboarding mode="couple" /></div>
    </Gate>
  );
}
