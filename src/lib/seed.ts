import type { Milestone, Task, User, Vendor, Wedding, BookingStatus, VendorCategory } from "./types";
import { generatePlan } from "./planGenerator";
import { shift, today, uid } from "./dates";

export const DEMO_USERS: User[] = [
  { email: "meera@demo.example.invalid", password: "demo1234", name: "Meera Kapoor", role: "couple" },
  { email: "priya@demo.example.invalid", password: "demo1234", name: "Priya Sharma", role: "planner" },
  { email: "rajesh@demo.example.invalid", password: "demo1234", name: "Rajesh Agarwal", role: "vendor" },
];

interface VendorSeed { name: string; category: VendorCategory; contact: string; status: BookingStatus; quoted: number; agreed: number; taskTitle?: string; ceremony?: string; paid?: number }

function buildWedding(
  base: Omit<Wedding, "id" | "planningStart" | "date"> & { daysToWedding: number; startedDaysAgo: number },
  vendorSeeds: VendorSeed[],
  tweak: (byTitle: (t: string) => Task | undefined) => void,
) {
  const t0 = today();
  const { daysToWedding, startedDaysAgo, ...rest } = base;
  const w: Wedding = { ...rest, id: uid("w"), date: shift(t0, daysToWedding), planningStart: shift(t0, -startedDaysAgo) };
  const { milestones, tasks } = generatePlan(w);
  for (const t of tasks) {
    if (t.dueDate < t0) t.status = "Completed";
    else if (t.dueDate <= shift(t0, 10)) t.status = "In Progress";
  }
  const byTitle = (s: string) => tasks.find((t) => t.title.toLowerCase().includes(s.toLowerCase()));
  const vendors: Vendor[] = vendorSeeds.map((v) => {
    const id = uid("v");
    if (v.taskTitle) {
      const t = byTitle(v.taskTitle);
      if (t) t.vendorId = id;
    }
    return {
      id, weddingId: w.id, name: v.name, category: v.category, contact: v.contact,
      phone: "+91 00000 00000", email: `${v.contact.split(" ")[0].toLowerCase()}@example.invalid`,
      status: v.status, quoted: v.quoted, agreed: v.agreed, notes: "", ceremony: v.ceremony,
      payments: v.agreed
        ? [
            ...(v.paid ? [{ id: uid("p"), description: "Advance", amount: v.paid, dueDate: shift(t0, -20), status: "Paid" as const, paidDate: shift(t0, -21) }] : []),
            { id: uid("p"), description: "Balance", amount: v.agreed - (v.paid ?? 0), dueDate: shift(w.date, -10), status: "Pending" as const },
          ]
        : [],
      documents: [],
    };
  });
  tweak(byTitle);
  return { wedding: w, milestones, tasks, vendors };
}

export interface SeedData { weddings: Wedding[]; milestones: Milestone[]; tasks: Task[]; vendors: Vendor[]; coupleWeddingId: string }

const fiveCeremonies = ["Engagement", "Haldi", "Mehendi", "Sangeet", "Wedding"];

export function makeSeed(): SeedData {
  const t0 = today();
  const couple = buildWedding(
    {
      owner: "couple", coupleNames: "Aarav & Meera", location: "Delhi NCR", guests: 300, budget: 4500000,
      ceremonies: fiveCeremonies.map((name, i) => ({ name, date: undefined as string | undefined, i })).map(({ name }) => ({ name })),
      style: "Traditional", priorities: ["Venue", "Food", "Photography"], daysToWedding: 182, startedDaysAgo: 60,
    },
    [
      { name: "The Leela Ambience", category: "Venue", contact: "Rahul Mehta", status: "Confirmed", quoted: 1500000, agreed: 1400000, paid: 500000, taskTitle: "venue", ceremony: "Wedding" },
      { name: "Spice Route Caterers", category: "Catering", contact: "Anil Gupta", status: "Negotiating", quoted: 950000, agreed: 0, taskTitle: "caterer", ceremony: "Wedding" },
      { name: "Lens & Light Studio", category: "Photography", contact: "Sana Qureshi", status: "Contacted", quoted: 350000, agreed: 0, taskTitle: "photographer" },
      { name: "Gulmohar Decor", category: "Decoration", contact: "Neha Arora", status: "Researching", quoted: 600000, agreed: 0, taskTitle: "decoration" },
      { name: "DJ Raunak", category: "Entertainment", contact: "Raunak Singh", status: "Confirmed", quoted: 120000, agreed: 110000, paid: 30000, taskTitle: "sangeet", ceremony: "Sangeet" },
    ],
    (by) => {
      const set = (s: string, p: Partial<Task>) => { const t = by(s); if (t) Object.assign(t, p); };
      set("budget", { status: "Completed" });
      set("venue", { status: "Completed" });
      set("caterer", { status: "In Progress", dueDate: shift(t0, 4) });
      set("photographer", { status: "In Progress", dueDate: shift(t0, -3) });
      set("guest list", { status: "In Progress", dueDate: shift(t0, 6) });
      set("menu", { dueDate: shift(t0, 12) });
    },
  );
  couple.wedding.ceremonies = fiveCeremonies.map((name, i) => ({ name, date: shift(couple.wedding.date, i - 4) }));

  const rohan = buildWedding(
    {
      owner: "planner", clientName: "Mehra Family", contactEmail: "sample-1@example.invalid", coupleNames: "Rohan & Ananya", location: "Jaipur",
      guests: 450, budget: 8000000, ceremonies: ["Mehendi", "Sangeet", "Wedding", "Reception"].map((name) => ({ name })),
      style: "Luxury", priorities: ["Decor", "Guest Experience"], daysToWedding: 40, startedDaysAgo: 220,
    },
    [
      { name: "Rambagh Palace", category: "Venue", contact: "Vikram Rathore", status: "Confirmed", quoted: 3500000, agreed: 3200000, paid: 1600000, taskTitle: "venue" },
      { name: "Royal Rasoi", category: "Catering", contact: "Mohan Lal", status: "Confirmed", quoted: 1800000, agreed: 1700000, paid: 600000, taskTitle: "caterer" },
      { name: "Marigold Events Decor", category: "Decoration", contact: "Tara Joshi", status: "Negotiating", quoted: 1400000, agreed: 0, taskTitle: "decoration" },
      { name: "Pink City Travels", category: "Transportation", contact: "Arjun Singh", status: "Contacted", quoted: 220000, agreed: 0, taskTitle: "transportation" },
      { name: "Frame Story", category: "Photography", contact: "Kavya Iyer", status: "Confirmed", quoted: 500000, agreed: 480000, paid: 200000, taskTitle: "photographer" },
    ],
    (by) => {
      const set = (s: string, p: Partial<Task>) => { const t = by(s); if (t) Object.assign(t, p); };
      set("decoration", { status: "In Progress", dueDate: shift(t0, -5) });
      set("hotel", { status: "In Progress", dueDate: shift(t0, -2) });
      set("transportation", { dueDate: shift(t0, 5) });
    },
  );

  const kabir = buildWedding(
    {
      owner: "planner", clientName: "Kabir Malhotra", contactEmail: "sample-2@example.invalid", coupleNames: "Kabir & Simran", location: "Mumbai",
      guests: 200, budget: 3000000, ceremonies: ["Engagement", "Haldi", "Mehendi", "Wedding"].map((name) => ({ name })),
      style: "Modern", priorities: ["Photography", "Budget"], daysToWedding: 290, startedDaysAgo: 20,
    },
    [
      { name: "Taj Lands End", category: "Venue", contact: "Rohit Desai", status: "Negotiating", quoted: 1200000, agreed: 0, taskTitle: "venue" },
      { name: "Coastal Kitchen Co.", category: "Catering", contact: "Fatima Shaikh", status: "Researching", quoted: 0, agreed: 0, taskTitle: "caterer" },
      { name: "Glam by Riya", category: "Makeup", contact: "Riya Kapoor", status: "Contacted", quoted: 80000, agreed: 0, taskTitle: "makeup" },
    ],
    (by) => {
      const t = by("budget"); if (t) t.status = "Completed";
    },
  );
  // copy Aarav & Meera into the planner portfolio as an independent wedding
  const am = buildWedding(
    {
      owner: "planner", clientName: "Kapoor Family", contactEmail: "sample-3@example.invalid", coupleNames: "Aarav & Meera", location: "Delhi NCR",
      guests: 300, budget: 4500000, ceremonies: fiveCeremonies.map((name) => ({ name })), style: "Traditional",
      priorities: ["Venue", "Food"], daysToWedding: 182, startedDaysAgo: 60,
    },
    [
      { name: "The Leela Ambience", category: "Venue", contact: "Rahul Mehta", status: "Confirmed", quoted: 1500000, agreed: 1400000, paid: 500000, taskTitle: "venue" },
      { name: "Spice Route Caterers", category: "Catering", contact: "Anil Gupta", status: "Negotiating", quoted: 950000, agreed: 0, taskTitle: "caterer" },
    ],
    (by) => {
      const set = (s: string, p: Partial<Task>) => { const t = by(s); if (t) Object.assign(t, p); };
      set("budget", { status: "Completed" }); set("venue", { status: "Completed" });
      set("caterer", { status: "In Progress", dueDate: shift(t0, 9) });
    },
  );

  const all = [couple, am, rohan, kabir];
  return {
    weddings: all.map((x) => x.wedding),
    milestones: all.flatMap((x) => x.milestones),
    tasks: all.flatMap((x) => x.tasks),
    vendors: all.flatMap((x) => x.vendors),
    coupleWeddingId: couple.wedding.id,
  };
}
