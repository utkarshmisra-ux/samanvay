import { supabase } from "./supabase";
import { loadWeddingVendors } from "./weddingVendorService";
import type {
  Wedding,
  Milestone,
  Task,
  Priority,
  TaskStatus,
  WeddingStyle,
  Ceremony,
  Vendor,
} from "./types";

interface WeddingRow {
  id: string;
  couple_names: string;
  client_name: string | null;
  contact_email: string | null;
  wedding_date: string;
  location: string;
  guests: number | string;
  budget: number | string;
  style: WeddingStyle;
  planning_start: string;
  ceremonies: Ceremony[] | null;
  priorities: string[] | null;
  notes: string | null;
}
interface MilestoneRow {
  id: string;
  title: string;
  description: string | null;
  target_date: string | null;
}
interface TaskRow {
  id: string;
  milestone_id: string | null;
  ceremony: string | null;
  title: string;
  description: string | null;
  owner: string | null;
  due_date: string | null;
  priority: Priority;
  status: TaskStatus;
  vendor_id: string | null;
}
interface DependencyRow {
  task_id: string;
  depends_on_task_id: string;
}

export interface LoadedWedding {
  wedding: Wedding;
  milestones: Milestone[];
  tasks: Task[];
  vendors?: Vendor[];
}

export async function loadCoupleWedding(): Promise<LoadedWedding | null> {
  if (!supabase) throw new Error("Supabase is not configured");

  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!authData.user) throw new Error("Not authenticated");

  const { data: weddings, error: weddingError } = await supabase
    .from("weddings")
    .select("*")
    .eq("owner_id", authData.user.id)
    .order("created_at", { ascending: false })
    .limit(1);

  if (weddingError) throw weddingError;
  if (!weddings?.length) return null;

  return loadWeddingPlan(weddings[0], "couple");
}

/** Owner-only portfolio: shared read membership does not grant management. */
export async function loadPlannerWeddings(): Promise<LoadedWedding[]> {
  if (!supabase) throw new Error("Supabase is not configured");
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error("Not authenticated");
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profileError) throw profileError;
  if (profile?.role !== "planner") throw new Error("Planner account required");

  const rows = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await supabase
      .from("weddings")
      .select("*")
      .eq("owner_id", user.id)
      .order("id")
      .range(offset, offset + 99);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 100) break;
  }
  const result: LoadedWedding[] = [];
  for (const row of rows) result.push(await loadWeddingPlan(row, "planner"));
  return result;
}

async function loadWeddingPlan(
  row: WeddingRow,
  owner: "couple" | "planner",
): Promise<LoadedWedding> {
  if (!supabase) throw new Error("Supabase is not configured");
  const weddingId = row.id as string;

  const [milestoneRows, taskRows, dependencyRows, vendors] = await Promise.all([
    loadPlanRows<MilestoneRow>("milestones", "*", weddingId),
    loadPlanRows<TaskRow>("tasks", "*", weddingId),
    loadPlanRows<DependencyRow>("task_dependencies", "task_id, depends_on_task_id", weddingId),
    loadWeddingVendors(weddingId),
  ]);

  const wedding: Wedding = {
    id: weddingId,
    owner,
    coupleNames: row.couple_names,
    clientName: row.client_name ?? undefined,
    contactEmail: row.contact_email ?? undefined,
    date: row.wedding_date,
    location: row.location,
    guests: Number(row.guests),
    budget: Number(row.budget),
    style: row.style as WeddingStyle,
    planningStart: row.planning_start,
    ceremonies: (row.ceremonies ?? []) as Ceremony[],
    priorities: (row.priorities ?? []) as string[],
    notes: row.notes ?? undefined,
  };

  const milestones: Milestone[] = milestoneRows.map((m) => ({
    id: m.id,
    weddingId,
    title: m.title,
    description: m.description ?? "",
    targetDate: m.target_date ?? "",
  }));

  const tasks: Task[] = taskRows.map((t) => ({
    id: t.id,
    weddingId,
    milestoneId: t.milestone_id ?? "",
    ceremony: t.ceremony ?? undefined,
    title: t.title,
    description: t.description ?? "",
    owner: t.owner ?? "",
    dueDate: t.due_date ?? "",
    priority: t.priority as Priority,
    status: t.status as TaskStatus,
    vendorId: t.vendor_id ?? undefined,
    dependsOn: dependencyRows.filter((d) => d.task_id === t.id).map((d) => d.depends_on_task_id),
  }));

  return { wedding, milestones, tasks, vendors };
}

// Stable pagination prevents the default API row limit from dropping plan records.
async function loadPlanRows<Row>(
  table: string,
  columns: string,
  weddingId: string,
): Promise<Row[]> {
  if (!supabase) throw new Error("Supabase is not configured");
  const rows: Row[] = [];
  for (let offset = 0; ; offset += 100) {
    let query = supabase.from(table).select(columns).eq("wedding_id", weddingId);
    query =
      table === "task_dependencies"
        ? query.order("task_id").order("depends_on_task_id")
        : query.order("id");
    const { data, error } = await query.range(offset, offset + 99);
    if (error) throw error;
    rows.push(...((data ?? []) as unknown as Row[]));
    if (!data || data.length < 100) break;
  }
  return rows;
}
