import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/wa/AuthForm";

export const Route = createFileRoute("/signup")({
  validateSearch: (s: Record<string, unknown>): { role?: "couple" | "planner" | "vendor" } =>
    s.role === "planner" || s.role === "couple" || s.role === "vendor" ? { role: s.role } : {},
  head: () => ({
    meta: [
      { title: "Sign up · Samanvay" },
      { name: "description", content: "Create a Samanvay account as a couple or a professional wedding planner." },
      { property: "og:title", content: "Sign up · Samanvay" },
      { property: "og:description", content: "Create a Samanvay account as a couple or a professional wedding planner." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  const { role } = Route.useSearch();
  return <AuthForm mode="signup" initialRole={role} key={role} />;
}
