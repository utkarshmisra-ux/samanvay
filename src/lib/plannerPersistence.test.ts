import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadCoupleWedding, loadPlannerWeddings } from "./weddingLoader";
import { createSupabaseWeddingWithPlan, updateSupabaseWedding } from "./weddingService";
import { deleteSupabaseTask, saveSupabaseTask } from "./taskService";
import { saveSupabaseMilestone } from "./milestoneService";
import { makeSeed } from "./seed";

const db = vi.hoisted(() => ({
  user: { id: "planner-a" } as { id: string } | null,
  role: "planner",
  tables: {} as Record<string, Record<string, unknown>[]>,
  failures: {} as Record<string, Error>,
  queries: [] as { table: string; filters: unknown[][]; payload?: unknown; operation?: string }[],
  rpc: vi.fn(),
}));

vi.mock("./supabase", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: db.user }, error: null }) },
    rpc: db.rpc,
    from: (table: string) => {
      const log = {
        table,
        filters: [] as unknown[][],
        payload: undefined as unknown,
        operation: "read",
      };
      db.queries.push(log);
      const result = () => ({ data: db.tables[table] ?? [], error: db.failures[table] ?? null });
      const q = {
        select: () => q,
        eq: (...args: unknown[]) => {
          log.filters.push(args);
          return q;
        },
        order: () => q,
        limit: async () => result(),
        range: async (start: number, end: number) => ({
          ...result(),
          data: result().data.slice(start, end + 1),
        }),
        single: async () => ({
          ...result(),
          data: table === "profiles" ? { role: db.role } : (result().data[0] ?? null),
        }),
        update: (payload: unknown) => {
          log.payload = payload;
          log.operation = "update";
          return q;
        },
        upsert: (payload: unknown) => {
          log.payload = payload;
          log.operation = "upsert";
          return q;
        },
        delete: () => {
          log.operation = "delete";
          return q;
        },
      };
      return q;
    },
  },
}));

const row = {
  id: "w-cloud",
  couple_names: "Client couple",
  client_name: "Client",
  wedding_date: "2027-06-01",
  location: "Jaipur",
  guests: "150",
  budget: "2000000",
  style: "Traditional",
  planning_start: "2026-11-03",
  ceremonies: [{ name: "Wedding" }],
  priorities: [],
};

beforeEach(() => {
  db.user = { id: "planner-a" };
  db.role = "planner";
  db.tables = {
    weddings: [row],
    milestones: [{ id: "m-cloud", title: "Venue", target_date: "2027-01-01" }],
    tasks: [
      {
        id: "t-cloud",
        milestone_id: "m-cloud",
        title: "Book venue",
        priority: "High",
        status: "Not Started",
      },
    ],
    task_dependencies: [{ task_id: "t-cloud", depends_on_task_id: "t-before" }],
  };
  db.queries = [];
  db.failures = {};
  db.rpc.mockReset();
});

describe("planner persistence services", () => {
  it("loads owner-scoped client weddings and their plan without assigning couple ownership", async () => {
    const [loaded] = await loadPlannerWeddings();
    expect(loaded.wedding).toMatchObject({
      id: row.id,
      owner: "planner",
      clientName: "Client",
      guests: 150,
    });
    expect(loaded.tasks[0].dependsOn).toEqual(["t-before"]);
    expect(db.queries.find((q) => q.table === "weddings")?.filters).toContainEqual([
      "owner_id",
      "planner-a",
    ]);
    for (const q of db.queries.filter((q) =>
      ["milestones", "tasks", "task_dependencies"].includes(q.table),
    )) {
      expect(q.filters).toContainEqual(["wedding_id", "w-cloud"]);
    }
    expect(db.queries.some((q) => q.table === "wedding_members")).toBe(false);
  });

  it("handles an empty portfolio and propagates plan failures", async () => {
    db.tables.weddings = [];
    expect(await loadPlannerWeddings()).toEqual([]);
    db.tables.weddings = [row];
    db.failures.tasks = new Error("Network unavailable");
    await expect(loadPlannerWeddings()).rejects.toThrow("Network unavailable");
  });

  it("rejects missing authentication and non-planner profiles before querying weddings", async () => {
    db.user = null;
    await expect(loadPlannerWeddings()).rejects.toThrow("Not authenticated");
    db.user = { id: "couple-a" };
    db.role = "couple";
    await expect(loadPlannerWeddings()).rejects.toThrow("Planner account required");
    expect(db.queries.some((q) => q.table === "weddings")).toBe(false);
  });

  it("does not truncate plans at a page boundary", async () => {
    db.tables.tasks = Array.from({ length: 101 }, (_, id) => ({
      ...db.tables.tasks[0],
      id: `task-${id}`,
    }));
    expect((await loadPlannerWeddings())[0].tasks).toHaveLength(101);
    expect(db.queries.filter((q) => q.table === "tasks")).toHaveLength(2);
  });

  it("preserves couple loading semantics", async () => {
    const data = await loadCoupleWedding();
    expect(data?.wedding.owner).toBe("couple");
    expect(db.queries[0].filters).toContainEqual(["owner_id", "planner-a"]);
  });

  it("uses the existing atomic creation and task RPCs with planner payloads", async () => {
    const seed = makeSeed();
    const wedding = seed.weddings.find((w) => w.owner === "planner")!;
    db.rpc.mockResolvedValueOnce({ data: "created-id", error: null });
    const plan = { milestones: seed.milestones, tasks: seed.tasks };
    expect(await createSupabaseWeddingWithPlan(wedding, plan)).toBe("created-id");
    expect(db.rpc).toHaveBeenCalledWith("create_wedding_with_plan", {
      p_wedding: wedding,
      p_milestones: plan.milestones,
      p_tasks: plan.tasks,
    });
    db.rpc.mockResolvedValueOnce({ data: seed.tasks[0].id, error: null });
    await saveSupabaseTask(seed.tasks[0]);
    expect(db.rpc).toHaveBeenLastCalledWith("save_task_with_dependencies", {
      p_task: seed.tasks[0],
    });
  });

  it("scopes wedding updates to the owner and confirms deletion and milestone saves", async () => {
    await updateSupabaseWedding(row.id, {
      clientName: "Updated",
      contactEmail: "client@example.com",
    });
    expect(db.queries[0]).toMatchObject({
      payload: { client_name: "Updated", contact_email: "client@example.com" },
    });
    expect(db.queries[0].filters).toContainEqual(["owner_id", "planner-a"]);
    await deleteSupabaseTask("t-cloud", row.id);
    expect(db.queries[1].filters).toEqual([
      ["id", "t-cloud"],
      ["wedding_id", row.id],
    ]);
    await saveSupabaseMilestone({
      id: "m-cloud",
      weddingId: row.id,
      title: "Venue",
      description: "",
      targetDate: "2027-01-01",
    });
    expect(db.queries[2].payload).toMatchObject({ wedding_id: row.id, target_date: "2027-01-01" });
    db.tables.tasks = [];
    await expect(deleteSupabaseTask("missing", row.id)).rejects.toThrow("not confirmed");
  });
});
