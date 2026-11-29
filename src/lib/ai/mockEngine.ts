/**
 * Demo assistant — rule-based, reads only the selected wedding's data.
 * Swap `respond` for a real AI call later; the UI only depends on AssistantReply.
 */
import type { ChatMessage, Task, Vendor, Wedding } from "../types";
import { blockers, computeAlerts, dependents, effectiveStatus, progress } from "../logic";
import { daysUntil, fmt, shift, today } from "../dates";

export interface AssistantContext { wedding: Wedding; tasks: Task[]; vendors: Vendor[] }
export type AssistantReply = Pick<ChatMessage, "text" | "cards" | "proposal">;

const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, fourteen: 14 };

function findTask(q: string, tasks: Task[]): Task | undefined {
  const words = q.toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter((w) => w.length > 3);
  const stem = (w: string) => w.replace(/(ation|ations|s)$/, "");
  let best: Task | undefined;
  let score = 0;
  for (const t of tasks) {
    const title = t.title.toLowerCase();
    const s = words.filter((w) => !["move", "deadline", "task", "days", "what", "that", "this", "with", "depend", "depends", "blocking", "approval"].includes(w))
      .filter((w) => title.includes(stem(w))).length;
    if (s > score) { score = s; best = t; }
  }
  return best;
}

export function respond(prompt: string, ctx: AssistantContext): AssistantReply {
  const q = prompt.toLowerCase();
  const { tasks, vendors, wedding } = ctx;
  const open = tasks.filter((t) => t.status !== "Completed");
  const alerts = computeAlerts(tasks, vendors);
  const t0 = today();

  // Move / shift deadline
  const move = q.match(/(?:move|shift|push|delay)\b.*?\bby\s+(\d+|[a-z]+)\s+day/);
  if (move) {
    const n = Number(move[1]) || NUM[move[1]] || 0;
    const task = findTask(q, open) ?? findTask(q, tasks);
    if (!task || !n) return { text: "I couldn't tell which task or how many days you meant. Try: \"Move the invitation deadline by five days.\"" };
    const to = shift(task.dueDate, n);
    const deps = dependents(task.id, tasks).filter((d) => d.dueDate < to);
    return {
      text: `Here's a proposed change. Nothing is updated until you approve it.${deps.length ? ` Note: ${deps.map((d) => `"${d.title}"`).join(", ")} depend on this and are due earlier than the new date.` : ""}`,
      proposal: { taskId: task.id, taskTitle: task.title, from: task.dueDate, to, reason: `Requested shift of ${n} day${n > 1 ? "s" : ""}.`, state: "pending" },
    };
  }

  // Caterer / vendor delay
  if (/(caterer|vendor).*(delay|late|not confirm|hasn)/.test(q) || /delayed confirmation/.test(q)) {
    const cat = vendors.find((v) => v.category === "Catering");
    const menu = tasks.find((t) => /menu/i.test(t.title) && t.status !== "Completed");
    const reply: AssistantReply = {
      text: `${cat ? `${cat.name} is currently "${cat.status}".` : "No caterer is recorded yet."} Suggested steps: 1) Call ${cat?.contact ?? "the caterer"} with a firm confirmation date. 2) Keep one backup caterer shortlisted. 3) Push dependent tasks so they stay realistic.`,
      cards: menu ? [{ title: menu.title, detail: `Depends on caterer confirmation · due ${fmt(menu.dueDate)}`, tone: "warning", taskId: menu.id }] : [],
    };
    if (menu) reply.proposal = { taskId: menu.id, taskTitle: menu.title, from: menu.dueDate, to: shift(menu.dueDate, 5), reason: "Caterer confirmation is delayed.", state: "pending" };
    return reply;
  }

  // Dependencies
  if (/depend|blocking|block(ed)? by|what is blocking/.test(q)) {
    const task = findTask(q, tasks);
    if (task) {
      const deps = dependents(task.id, tasks);
      const b = blockers(task, tasks);
      return {
        text: `"${task.title}" is ${effectiveStatus(task, tasks).toLowerCase()}. ${b.length ? `It's waiting on ${b.length} task(s).` : "Nothing is blocking it."} ${deps.length ? `${deps.length} task(s) depend on it.` : "No other tasks depend on it."}`,
        cards: [
          ...b.map((x) => ({ title: `Waiting on: ${x.title}`, detail: `${effectiveStatus(x, tasks)} · due ${fmt(x.dueDate)}`, tone: "critical" as const, taskId: x.id })),
          ...deps.map((x) => ({ title: `Depends on it: ${x.title}`, detail: `Due ${fmt(x.dueDate)}`, tone: "info" as const, taskId: x.id })),
        ],
      };
    }
  }

  // Risk / overdue / recovery
  if (/risk|overdue|recovery|behind|critical/.test(q)) {
    const top = alerts.filter((a) => a.kind !== "Upcoming Deadline").slice(0, 5);
    if (!top.length) return { text: "Good news — nothing is overdue or blocked right now." };
    return {
      text: /recovery/.test(q)
        ? "Recovery plan: tackle these in order. Clear overdue items first, then unblock dependent tasks, then chase pending vendors."
        : `${top.length} item(s) need attention for ${wedding.coupleNames}:`,
      cards: top.map((a) => ({ title: a.title, detail: `${a.kind}: ${a.explanation} → ${a.action}`, tone: a.severity === "critical" ? "critical" : "warning", taskId: a.taskId })),
    };
  }

  // Vendor confirmations
  if (/vendor|confirm|booking/.test(q)) {
    const pending = vendors.filter((v) => !["Confirmed", "Cancelled"].includes(v.status));
    return {
      text: pending.length ? `${pending.length} vendor(s) aren't confirmed yet:` : "All recorded vendors are confirmed.",
      cards: pending.map((v) => ({ title: `${v.name} · ${v.category}`, detail: `Status: ${v.status}. Contact ${v.contact}.`, tone: "warning" })),
    };
  }

  // Focus / priorities / deadlines (default)
  const upcoming = [...open]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || (b.priority === "High" ? 1 : 0) - (a.priority === "High" ? 1 : 0))
    .filter((t) => effectiveStatus(t, tasks) !== "Blocked")
    .slice(0, /three|3/.test(q) ? 3 : 4);
  const p = progress(tasks);
  return {
    text: `${wedding.coupleNames} is ${p.pct}% planned with ${daysUntil(wedding.date, t0)} days to go. Here's what to focus on next:`,
    cards: upcoming.map((t) => {
      const d = daysUntil(t.dueDate, t0);
      return { title: t.title, detail: `${t.priority} priority · ${d < 0 ? `${-d} days overdue` : `due in ${d} days`} · owner ${t.owner}`, tone: d < 0 ? "critical" : d <= 7 ? "warning" : "info", taskId: t.id };
    }),
  };
}

export const COUPLE_PROMPTS = [
  "What should I focus on this week?",
  "Which tasks are at risk?",
  "My caterer has delayed confirmation. What should I do?",
  "Move my invitation deadline by five days.",
  "What tasks depend on the venue booking?",
  "Suggest a recovery plan for overdue tasks.",
];
export const PLANNER_PROMPTS = [
  "What are the critical deadlines for this client?",
  "Which vendor confirmations are pending?",
  "Suggest the next three priorities.",
  "What is blocking menu finalization?",
  "Move the decoration approval task by two days.",
];
