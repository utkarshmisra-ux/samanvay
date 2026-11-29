import type { Task, Vendor, Milestone } from "./types";
import { daysUntil, today as todayFn } from "./dates";

/** A task is blocked when any prerequisite is not completed (unless it's done itself). */
export function isBlocked(task: Task, all: Task[]): boolean {
  if (task.status === "Completed") return false;
  return task.dependsOn.some((id) => {
    const dep = all.find((t) => t.id === id);
    return dep ? dep.status !== "Completed" : false;
  });
}

export function blockers(task: Task, all: Task[]): Task[] {
  return task.dependsOn
    .map((id) => all.find((t) => t.id === id))
    .filter((t): t is Task => !!t && t.status !== "Completed");
}

export function dependents(taskId: string, all: Task[]): Task[] {
  return all.filter((t) => t.dependsOn.includes(taskId));
}

/** Status the UI shows: Blocked when prerequisites are incomplete, otherwise the stored status (minus stale Blocked). */
export function effectiveStatus(task: Task, all: Task[]): Task["status"] {
  if (task.status === "Completed") return "Completed";
  if (isBlocked(task, all)) return "Blocked";
  if (task.status === "Blocked") return "Not Started";
  return task.status;
}

/** True if giving `taskId` the prerequisites `deps` would create a cycle. */
export function wouldCreateCycle(taskId: string, deps: string[], all: Task[]): boolean {
  const graph = new Map(all.map((t) => [t.id, t.id === taskId ? deps : t.dependsOn]));
  if (!graph.has(taskId)) graph.set(taskId, deps);
  const stack = [...deps];
  const seen = new Set<string>();
  while (stack.length) {
    const id = stack.pop()!;
    if (id === taskId) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...(graph.get(id) ?? []));
  }
  return false;
}

export function progress(tasks: Task[]) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "Completed").length;
  return { total, done, pending: total - done, pct: total ? Math.round((done / total) * 100) : 0 };
}

export type AlertKind = "Overdue" | "Upcoming Deadline" | "Blocked Task" | "Vendor Risk";
export interface SmartAlert {
  id: string;
  kind: AlertKind;
  severity: "critical" | "warning" | "info";
  title: string;
  explanation: string;
  action: string;
  taskId?: string;
  vendorId?: string;
}

export function computeAlerts(tasks: Task[], vendors: Vendor[], ref = todayFn()): SmartAlert[] {
  const out: SmartAlert[] = [];
  for (const t of tasks) {
    if (t.status === "Completed") continue;
    const d = daysUntil(t.dueDate, ref);
    if (d < 0) {
      out.push({
        id: `od_${t.id}`, kind: "Overdue", severity: "critical", taskId: t.id, title: t.title,
        explanation: `Was due ${-d} day${d === -1 ? "" : "s"} ago and is still ${effectiveStatus(t, tasks).toLowerCase()}.`,
        action: "Complete it now or move the deadline with a realistic new date.",
      });
    } else if (d <= 7) {
      out.push({
        id: `up_${t.id}`, kind: "Upcoming Deadline", severity: "warning", taskId: t.id, title: t.title,
        explanation: d === 0 ? "Due today." : `Due in ${d} day${d === 1 ? "" : "s"}.`,
        action: "Block time this week to finish it.",
      });
    }
    const b = blockers(t, tasks);
    if (b.length) {
      out.push({
        id: `bl_${t.id}`, kind: "Blocked Task", severity: d <= 14 ? "critical" : "warning", taskId: t.id, title: t.title,
        explanation: `Waiting on: ${b.map((x) => x.title).join(", ")}.`,
        action: `Finish "${b[0].title}" first to unblock this task.`,
      });
    }
  }
  for (const v of vendors) {
    if (v.status === "Confirmed" || v.status === "Cancelled") continue;
    const related = tasks.filter((t) => t.vendorId === v.id && t.status !== "Completed");
    const risky = related.find((t) => daysUntil(t.dueDate, ref) <= 14);
    if (risky) {
      const d = daysUntil(risky.dueDate, ref);
      out.push({
        id: `vr_${v.id}`, kind: "Vendor Risk", severity: d < 0 ? "critical" : "warning", vendorId: v.id, taskId: risky.id,
        title: `${v.name} (${v.category})`,
        explanation: `Booking is still "${v.status}" and "${risky.title}" is ${d < 0 ? "overdue" : `due in ${d} days`}.`,
        action: `Follow up with ${v.contact || "the vendor"} to confirm the booking.`,
      });
    }
  }
  const rank = { critical: 0, warning: 1, info: 2 };
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

export function milestoneProgress(m: Milestone, tasks: Task[]) {
  return progress(tasks.filter((t) => t.milestoneId === m.id));
}

export function riskLevel(alerts: SmartAlert[]): "On Track" | "Needs Attention" | "At Risk" {
  const crit = alerts.filter((a) => a.severity === "critical").length;
  if (crit >= 2) return "At Risk";
  if (crit >= 1 || alerts.length >= 3) return "Needs Attention";
  return "On Track";
}

export function vendorTotals(v: Vendor) {
  const paid = v.payments.filter((p) => p.status === "Paid").reduce((s, p) => s + p.amount, 0);
  return { agreed: v.agreed, paid, remaining: Math.max(0, v.agreed - paid) };
}
