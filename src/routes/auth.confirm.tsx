import { createFileRoute } from "@tanstack/react-router";
import { EmailConfirmation } from "@/components/wa/EmailConfirmation";

export const Route = createFileRoute("/auth/confirm")({
  head: () => ({
    meta: [
      { title: "Email confirmation · Samanvay" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: EmailConfirmation,
});
