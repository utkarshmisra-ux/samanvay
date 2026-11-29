import { createFileRoute } from "@tanstack/react-router";
import { PasswordRecovery } from "@/components/wa/PasswordRecovery";

export const Route = createFileRoute("/auth/reset-password")({ component: PasswordRecovery });
