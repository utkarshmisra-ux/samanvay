import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteWeddingVendor, loadWeddingVendors, saveVendorPayment, saveWeddingVendor } from "./weddingVendorService";
import { useStore } from "./store";
import { makeSeed } from "./seed";
const db = vi.hoisted(() => ({ rows: {} as Record<string, unknown[]>, error: null as null | { code: string }, queries: [] as { table: string; filters: unknown[][]; operation?: string; payload?: unknown }[] }));
vi.mock("./supabase", () => ({ supabase: { from(table: string) {
  const log = { table, filters: [] as unknown[][], operation: "read", payload: undefined as unknown }; db.queries.push(log);
  const q = {
    select: () => q, order: () => q,
    eq: (...args: unknown[]) => { log.filters.push(args); return q; },
    in: (...args: unknown[]) => { log.filters.push(args); return q; },
    range: async (start: number, end: number) => ({ data: (db.rows[table] ?? []).slice(start, end + 1), error: db.error }),
    single: async () => ({ data: db.rows[table]?.[0] ?? null, error: db.error }),
    insert: (payload: unknown) => { log.payload = payload; log.operation = "insert"; return q; },
    update: (payload: unknown) => { log.payload = payload; log.operation = "update"; return q; },
    delete: () => { log.operation = "delete"; return q; },
  }; return q;
} } }));
const seed = makeSeed();
const vendor = { ...seed.vendors[0], id: "vendor-a", weddingId: "wedding-a", payments: [], documents: [] };
beforeEach(() => {
  db.error = null; db.queries = []; db.rows = { wedding_vendors: [{ id: vendor.id }] };
  useStore.setState(useStore.getInitialState(), true); localStorage.clear();
});
describe("wedding vendor cloud persistence", () => {
  it("updates only scoped writable fields, keeping ownership and linked payments out of the payload", async () => {
    await saveWeddingVendor(vendor, false);
    expect(db.queries[0].operation).toBe("update");
    expect(db.queries[0].filters).toEqual([["id", vendor.id], ["wedding_id", vendor.weddingId]]);
    expect(db.queries[0].payload).not.toHaveProperty("owner_id");
    expect(db.queries[0].payload).not.toHaveProperty("wedding_id");
    expect(db.queries[0].payload).not.toHaveProperty("payments");
  });
  it("rejects zero-row saves and identifies linked-task deletion failures", async () => {
    db.rows.wedding_vendors = [];
    await expect(saveWeddingVendor(vendor, false)).rejects.toThrow("not confirmed");
    db.error = { code: "23503" };
    await expect(deleteWeddingVendor(vendor.id, vendor.weddingId)).rejects.toThrow("Unlink");
  });
  it("loads wedding-scoped contacts and maps manual payment amounts without document fabrication", async () => {
    db.rows.wedding_vendors = [{ id: vendor.id, wedding_id: vendor.weddingId, name: "Saved business", quoted_amount: "100", agreed_amount: "90", notes: "" }];
    db.rows.wedding_vendor_payments = [{ id: "payment-a", wedding_vendor_id: vendor.id, amount: "50", description: "Advance", due_date: "2027-01-01", status: "Pending", paid_date: null }];
    const [loaded] = await loadWeddingVendors(vendor.weddingId);
    expect(loaded).toMatchObject({ quoted: 100, agreed: 90, documents: [], payments: [{ amount: 50 }] });
    expect(db.queries[0].filters).toEqual([["wedding_id", vendor.weddingId]]);
    expect(db.queries[1].filters).toEqual([["wedding_vendor_id", [vendor.id]]]);
  });
  it("does not update frontend state or leak cloud data to storage on failed vendor writes", async () => {
    const account = { id: "user-a", email: "a@example.test", name: "A", role: "couple" as const };
    useStore.getState().setSupabaseSession(account);
    useStore.getState().loadCloudWedding({ wedding: { ...seed.weddings[0], id: vendor.weddingId }, milestones: [], tasks: [], vendors: [vendor] });
    db.error = { code: "42501" };
    await expect(useStore.getState().upsertVendor({ ...vendor, name: "Cloud-only private change" })).rejects.toBe(db.error);
    expect(useStore.getState().vendors[0].name).toBe(vendor.name);
    expect(localStorage.getItem("samanvay-demo-v1")).not.toContain("Cloud-only private change");
  });
  it("saves a manual record separately and keeps Pending dates null", async () => {
    const payment = { id: "p-a", description: "Advance", amount: 50, dueDate: "2027-01-01", status: "Pending" as const };
    db.rows.wedding_vendor_payments = [{ id: payment.id, description: payment.description, amount: "50", due_date: payment.dueDate, status: payment.status, paid_date: null }];
    expect(await saveVendorPayment(vendor.id, payment, true)).toMatchObject({ amount: 50 });
    expect(db.queries[0].payload).toMatchObject({ wedding_vendor_id: vendor.id, paid_date: null });
  });
  it("rejects stale vendor saves after an account switch", async () => {
    const account = { id: "user-a", email: "a@example.test", name: "A", role: "couple" as const };
    useStore.getState().setSupabaseSession(account);
    useStore.getState().loadCloudWedding({ wedding: { ...seed.weddings[0], id: vendor.weddingId }, milestones: [], tasks: [], vendors: [vendor] });
    const save = useStore.getState().upsertVendor({ ...vendor, name: "Private delayed save" });
    useStore.getState().setSupabaseSession({ ...account, id: "user-b" });
    await expect(save).rejects.toThrow("Account changed");
    expect(useStore.getState().vendors).toEqual([]);
    expect(localStorage.getItem("samanvay-demo-v1")).not.toContain("Private delayed save");
  });
});
