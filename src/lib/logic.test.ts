import { describe, expect, it } from "vitest";
import { computeAlerts, effectiveStatus, progress, wouldCreateCycle } from "./logic";
import type { Task, Vendor } from "./types";

const T = (id: string, p: Partial<Task> = {}): Task => ({
  id, weddingId: "w", milestoneId: "m", title: id, description: "", owner: "", dueDate: "2030-01-20",
  priority: "Medium", status: "Not Started", dependsOn: [], ...p,
});

describe("dependencies", () => {
  it("menu is blocked while caterer booking is incomplete, and unblocks when completed", () => {
    const a = T("caterer");
    const b = T("menu", { dependsOn: ["caterer"] });
    expect(effectiveStatus(b, [a, b])).toBe("Blocked");
    const done = { ...a, status: "Completed" as const };
    expect(effectiveStatus(b, [done, b])).toBe("Not Started");
  });
  it("prevents circular dependencies", () => {
    const tasks = [T("a"), T("b", { dependsOn: ["a"] }), T("c", { dependsOn: ["b"] })];
    expect(wouldCreateCycle("a", ["c"], tasks)).toBe(true);
    expect(wouldCreateCycle("a", ["a"], tasks)).toBe(true);
    expect(wouldCreateCycle("c", ["a"], tasks)).toBe(false);
  });
});

describe("alerts", () => {
  const ref = "2030-01-10";
  it("flags overdue, due-within-7-days, and ignores completed", () => {
    const tasks = [T("late", { dueDate: "2030-01-09" }), T("soon", { dueDate: "2030-01-17" }), T("later", { dueDate: "2030-01-18" }), T("done", { dueDate: "2030-01-01", status: "Completed" })];
    const kinds = computeAlerts(tasks, [], ref).map((a) => `${a.kind}:${a.taskId}`);
    expect(kinds).toContain("Overdue:late");
    expect(kinds).toContain("Upcoming Deadline:soon");
    expect(kinds.some((k) => k.endsWith(":later"))).toBe(false);
    expect(kinds.some((k) => k.endsWith(":done"))).toBe(false);
  });
  it("flags vendor risk only for unconfirmed vendors with a task due within 14 days", () => {
    const v = (id: string, status: Vendor["status"]): Vendor => ({ id, weddingId: "w", name: id, category: "Catering", contact: "", phone: "", email: "", status, quoted: 0, agreed: 0, notes: "", payments: [], documents: [] });
    const tasks = [T("t1", { vendorId: "pending", dueDate: "2030-01-20" }), T("t2", { vendorId: "ok", dueDate: "2030-01-20" })];
    const ids = computeAlerts(tasks, [v("pending", "Negotiating"), v("ok", "Confirmed")], ref).filter((a) => a.kind === "Vendor Risk").map((a) => a.vendorId);
    expect(ids).toEqual(["pending"]);
  });
});

it("progress percentage counts completed tasks", () => {
  expect(progress([T("a", { status: "Completed" }), T("b"), T("c"), T("d")]).pct).toBe(25);
});
