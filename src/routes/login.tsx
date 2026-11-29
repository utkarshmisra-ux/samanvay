import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/wa/AuthForm";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log in · Samanvay" },
      { name: "description", content: "Sign in to Samanvay as a couple or a wedding planner." },
      { property: "og:title", content: "Log in · Samanvay" },
      { property: "og:description", content: "Sign in to Samanvay as a couple or a wedding planner." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  return <AuthForm mode="login" />;
}
