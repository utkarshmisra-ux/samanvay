import type { Milestone, Task, Wedding, Priority } from "./types";
import { daysBetween, shift, today, uid } from "./dates";

interface TplTask { key: string; title: string; desc: string; owner: string; priority: Priority; ceremony?: string; deps?: string[]; vendorCat?: string }
interface TplMilestone { title: string; description: string; frac: number; tasks: TplTask[] }

/** Deterministic template — milestones placed at fractions of the planning window. */
function template(w: Pick<Wedding, "ceremonies" | "priorities" | "style" | "guests">): TplMilestone[] {
  const has = (c: string) => w.ceremonies.some((x) => x.name === c);
  const ms: TplMilestone[] = [
    {
      title: "Venue & major vendor bookings", description: "Lock the foundations: venue, caterer and photographer.", frac: 0.15,
      tasks: [
        { key: "budget", title: "Finalise overall budget split", desc: "Allocate the budget across ceremonies and vendor categories.", owner: "Couple", priority: "High" },
        { key: "venue", title: "Book wedding venue", desc: `Shortlist and book a venue for ~${w.guests} guests.`, owner: "Couple", priority: "High", deps: ["budget"], vendorCat: "Venue" },
        { key: "caterer", title: "Confirm caterer booking", desc: "Sign the catering contract and pay the advance.", owner: "Family", priority: "High", deps: ["venue"], vendorCat: "Catering" },
        { key: "photo", title: "Book photographer & videographer", desc: "Compare portfolios and confirm the team.", owner: "Couple", priority: w.priorities.includes("Photography") ? "High" : "Medium", vendorCat: "Photography" },
      ],
    },
    {
      title: "Guest list & invitations", description: "Agree on guests and send invitations on time.", frac: 0.35,
      tasks: [
        { key: "guests", title: "Finalise guest list", desc: "Merge family lists and confirm headcount.", owner: "Family", priority: "High" },
        { key: "invites", title: "Design and order invitations", desc: "Approve design and print/e-invite.", owner: "Couple", priority: "Medium", deps: ["guests"] },
        { key: "stay", title: "Block hotel rooms for outstation guests", desc: "Negotiate a group rate near the venue.", owner: "Family", priority: "Medium", deps: ["guests", "venue"], vendorCat: "Accommodation" },
      ],
    },
    {
      title: "Ceremony arrangements", description: "Plan each function in detail.", frac: 0.6,
      tasks: [
        { key: "decor", title: "Approve decoration concept", desc: `${w.style} theme moodboard and quote.`, owner: "Couple", priority: w.priorities.includes("Decor") ? "High" : "Medium", ceremony: "Wedding", deps: ["venue"], vendorCat: "Decoration" },
        { key: "menu", title: "Finalise wedding menu", desc: "Tasting session and final menu sign-off.", owner: "Family", priority: "High", ceremony: "Wedding", deps: ["caterer"], vendorCat: "Catering" },
        ...(has("Mehendi") ? [{ key: "mehendi", title: "Book mehendi artist", desc: "Confirm artists for bride and guests.", owner: "Bride", priority: "Medium" as Priority, ceremony: "Mehendi", vendorCat: "Makeup" }] : []),
        ...(has("Sangeet") ? [{ key: "sangeet", title: "Plan Sangeet performances & DJ", desc: "Choreographer, song list and DJ booking.", owner: "Friends", priority: "Medium" as Priority, ceremony: "Sangeet", vendorCat: "Entertainment" }] : []),
        ...(has("Haldi") ? [{ key: "haldi", title: "Arrange Haldi setup & supplies", desc: "Flowers, haldi paste, seating.", owner: "Family", priority: "Low" as Priority, ceremony: "Haldi" }] : []),
        { key: "outfits", title: "Finalise outfits for all ceremonies", desc: "Fittings and alterations.", owner: "Couple", priority: "Medium" },
      ],
    },
    {
      title: "Final vendor confirmations", description: "Reconfirm every vendor with timings.", frac: 0.82,
      tasks: [
        { key: "makeup", title: "Book bridal makeup trial", desc: "Trial and final look sign-off.", owner: "Bride", priority: "Medium", vendorCat: "Makeup" },
        { key: "reconfirm", title: "Reconfirm all vendors & timings", desc: "Share the run-sheet with every vendor.", owner: "Planner", priority: "High", deps: ["menu", "decor"] },
        { key: "transport", title: "Arrange guest transportation", desc: "Cars and shuttles between hotel and venue.", owner: "Family", priority: "Medium", deps: ["stay"], vendorCat: "Transportation" },
      ],
    },
    {
      title: "Logistics & final checks", description: "Seating, run-sheet, payments.", frac: 0.93,
      tasks: [
        { key: "runsheet", title: "Prepare day-of run sheet", desc: "Minute-by-minute schedule for each ceremony.", owner: "Planner", priority: "High", deps: ["reconfirm"] },
        { key: "payments", title: "Clear pending vendor payments", desc: "Settle balances due before the wedding.", owner: "Family", priority: "Medium" },
      ],
    },
    {
      title: "Wedding week", description: "Execution and coordination.", frac: 0.99,
      tasks: [
        { key: "emergency", title: "Pack wedding-day emergency kit", desc: "Safety pins, meds, chargers, snacks.", owner: "Friends", priority: "Low" },
        { key: "brief", title: "Brief family coordinators", desc: "Assign point people per ceremony.", owner: "Couple", priority: "Medium", deps: ["runsheet"] },
      ],
    },
  ];
  return ms;
}

export interface GeneratedPlan { milestones: Milestone[]; tasks: Task[] }

export function generatePlan(w: Wedding): GeneratedPlan {
  const start = w.planningStart || today();
  const span = Math.max(14, daysBetween(start, w.date));
  const keyToId: Record<string, string> = {};
  const tpl = template(w);
  tpl.forEach((m) => m.tasks.forEach((t) => (keyToId[t.key] = uid("t"))));
  const milestones: Milestone[] = [];
  const tasks: Task[] = [];
  tpl.forEach((m) => {
    const mid = uid("m");
    const target = shift(start, Math.round(span * m.frac));
    milestones.push({ id: mid, weddingId: w.id, title: m.title, description: m.description, targetDate: target });
    m.tasks.forEach((t, i) => {
      tasks.push({
        id: keyToId[t.key], weddingId: w.id, milestoneId: mid, ceremony: t.ceremony, title: t.title,
        description: t.desc, owner: t.owner, priority: t.priority, status: "Not Started",
        dueDate: shift(target, -Math.max(0, m.tasks.length - 1 - i) * 3),
        dependsOn: (t.deps ?? []).map((k) => keyToId[k]).filter(Boolean),
      });
    });
  });
  return { milestones, tasks };
}

/** Exposed for seeding: lets seed attach vendors to tasks by template key title. */
export const findTask = (tasks: Task[], title: string) => tasks.find((t) => t.title === title);
