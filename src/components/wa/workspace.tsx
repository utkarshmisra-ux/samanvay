import { createContext, useContext } from "react";
import { useNavigate } from "@tanstack/react-router";
import { create } from "zustand";
import type { Role } from "@/lib/types";

export interface Workspace { role: Role; weddingId: string | null }
export const WorkspaceCtx = createContext<Workspace>({ role: "couple", weddingId: null });
export const useWorkspace = () => useContext(WorkspaceCtx);

export type Page = "dashboard" | "timeline" | "tasks" | "vendors" | "alerts" | "assistant" | "discover";

/** Transient UI intents (not persisted): prefill the assistant, open a task. */
export const useIntent = create<{ prompt: string | null; focusTask: string | null; set: (p: Partial<{ prompt: string | null; focusTask: string | null }>) => void }>((set) => ({
  prompt: null,
  focusTask: null,
  set: (p) => set(p),
}));

export function useGo() {
  const navigate = useNavigate();
  const { role, weddingId } = useWorkspace();
  return (page: Page | "vendor", vendorId?: string) => {
    if (role === "couple") {
      switch (page) {
        case "dashboard": return navigate({ to: "/app" });
        case "timeline": return navigate({ to: "/app/timeline" });
        case "tasks": return navigate({ to: "/app/tasks" });
        case "vendors": return navigate({ to: "/app/vendors" });
        case "alerts": return navigate({ to: "/app/alerts" });
        case "assistant": return navigate({ to: "/app/assistant" });
        case "discover": return navigate({ to: "/app/discover" });
        case "vendor": return navigate({ to: "/app/vendors/$vendorId", params: { vendorId: vendorId! } });
      }
    }
    const params = { weddingId: weddingId! };
    switch (page) {
      case "dashboard": return navigate({ to: "/planner/$weddingId", params });
      case "timeline": return navigate({ to: "/planner/$weddingId/timeline", params });
      case "tasks": return navigate({ to: "/planner/$weddingId/tasks", params });
      case "vendors": return navigate({ to: "/planner/$weddingId/vendors", params });
      case "alerts": return navigate({ to: "/planner/$weddingId/alerts", params });
      case "assistant": return navigate({ to: "/planner/$weddingId/assistant", params });
      case "discover": return navigate({ to: "/planner/$weddingId/discover", params });
      case "vendor": return navigate({ to: "/planner/$weddingId/vendors/$vendorId", params: { ...params, vendorId: vendorId! } });
    }
  };
}

export function useOpenTask() {
  const go = useGo();
  const set = useIntent((s) => s.set);
  return (taskId: string) => {
    set({ focusTask: taskId });
    go("tasks");
  };
}

export function useAskAI() {
  const go = useGo();
  const set = useIntent((s) => s.set);
  return (prompt: string) => {
    set({ prompt });
    go("assistant");
  };
}
