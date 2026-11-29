import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  loadOwnVendor,
  loadVendorCatalog,
  loadVendorBusyDates,
  saveVendorBusiness,
  saveVendorCalendar,
  deleteVendorCalendar,
} from "./vendorService";
import {
  uploadVendorImage,
  removeVendorImage,
  validateVendorImage,
  MAX_VENDOR_IMAGE_BYTES,
} from "./vendorMediaService";
import type { VendorProfile } from "./types";

// Exercise future Storage implementation in isolation. V0.1's real disabled
// boundary is checked separately; these mocks do not establish live Storage RLS.
vi.mock("./releaseScope", () => ({ CLOUD_PORTFOLIO_ENABLED: true }));

const db = vi.hoisted(() => ({
  user: "vendor-a",
  tables: {} as Record<string, Record<string, unknown>[]>,
  failures: {} as Record<string, { message: string; code?: string }>,
  queries: [] as {
    table: string;
    filters: unknown[][];
    payload?: Record<string, unknown>;
    operation: string;
  }[],
  rpc: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("./supabase", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: db.user } }, error: null }) },
    rpc: db.rpc,
    storage: {
      from: () => ({
        upload: db.upload,
        remove: db.remove,
        getPublicUrl: (path: string) => ({
          data: {
            publicUrl: `https://example.test/storage/v1/object/public/vendor-portfolios/${path}`,
          },
        }),
      }),
    },
    from: (table: string) => {
      const log = {
        table,
        filters: [] as unknown[][],
        payload: undefined as Record<string, unknown> | undefined,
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
        in: (...args: unknown[]) => {
          log.filters.push(args);
          return q;
        },
        order: () => q,
        range: async (start: number, end: number) => ({
          ...result(),
          data: result().data.slice(start, end + 1),
        }),
        single: async () => ({ ...result(), data: result().data[0] ?? null }),
        maybeSingle: async () => ({ ...result(), data: result().data[0] ?? null }),
        insert: (payload: Record<string, unknown>) => {
          log.operation = "insert";
          log.payload = payload;
          return q;
        },
        update: (payload: Record<string, unknown>) => {
          log.operation = "update";
          log.payload = payload;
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
const vendorId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const imageId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const row = {
  id: vendorId,
  business_name: "Cloud business",
  category: "Photography",
  city: "Delhi",
  contact_name: "Private owner",
  phone: "1234567890",
  email: "private@example.test",
  years_experience: 3,
  weddings_completed: 12,
  description: "Wedding photography",
  starting_price: "1000",
  verified: false,
};
const form = {
  id: "not-a-database-id",
  businessName: "Cloud business",
  category: "Photography",
  city: "Delhi",
  contactName: "Owner",
  phone: "1234567890",
  email: "owner@example.test",
  years: 3,
  weddingsDone: 12,
  description: "Wedding photography",
  startingPrice: 1000,
  verified: true,
  portfolio: [],
  blockedDates: [],
  events: [],
  reviewCount: 500,
} as VendorProfile;
beforeEach(() => {
  vi.resetAllMocks();
  db.user = "vendor-a";
  db.queries = [];
  db.failures = {};
  db.tables = { vendor_profiles: [row], vendor_portfolio: [], vendor_calendar_events: [] };
  db.upload.mockResolvedValue({ error: null });
  db.remove.mockResolvedValue({ error: null });
  vi.spyOn(crypto, "randomUUID").mockReturnValue(imageId);
});

describe("vendor persistence contracts (mocked Supabase, not live RLS)", () => {
  it("loads only the authenticated owner's real business with portfolio and calendar", async () => {
    db.tables.vendor_calendar_events = [
      { id: "e1", event_date: "2027-01-01", title: "Private event", event_type: "event" },
      { id: "e2", event_date: "2027-01-02", title: "Private block", event_type: "blocked" },
      { id: "e3", event_date: "2027-01-03", title: "Private booking", event_type: "booking" },
    ];
    const profile = await loadOwnVendor("vendor-a");
    expect(profile?.blockedDates).toEqual(["2027-01-02"]);
    expect(profile?.events).toHaveLength(1);
    expect(profile?.calendarEntries).toHaveLength(3);
    expect(db.queries[0].filters).toContainEqual(["owner_id", "vendor-a"]);
    expect(db.queries[0].filters).toContainEqual(["is_demo", false]);
    expect(
      db.queries
        .slice(1)
        .every((q) => q.filters.some((f) => f[0] === "vendor_profile_id" && f[1] === vendorId)),
    ).toBe(true);
  });
  it("distinguishes no business from a failed read and rejects changed identity", async () => {
    db.tables.vendor_profiles = [];
    expect(await loadOwnVendor("vendor-a")).toBeNull();
    db.failures.vendor_profiles = { message: "Offline" };
    await expect(loadOwnVendor("vendor-a")).rejects.toMatchObject({ message: "Offline" });
    await expect(loadOwnVendor("other-user")).rejects.toThrow("account changed");
  });
  it("creates with the Auth UID and safe trust defaults, never the form id", async () => {
    await saveVendorBusiness("vendor-a", form);
    expect(db.queries[0].payload).toMatchObject({
      owner_id: "vendor-a",
      verified: false,
      is_demo: false,
    });
    expect(db.queries[0].payload).not.toHaveProperty("id");
    expect(db.queries[0].payload).not.toHaveProperty("reviewCount");
  });
  it("updates through a field whitelist and owner/id scope; reports duplicate-owner errors", async () => {
    await saveVendorBusiness("vendor-a", form, vendorId);
    expect(db.queries[0].payload).not.toHaveProperty("verified");
    expect(db.queries[0].payload).not.toHaveProperty("is_demo");
    expect(db.queries[0].payload).not.toHaveProperty("owner_id");
    expect(db.queries[0].filters).toContainEqual(["owner_id", "vendor-a"]);
    expect(db.queries[0].filters).toContainEqual(["id", vendorId]);
    db.failures.vendor_profiles = { message: "duplicate", code: "23505" };
    await expect(saveVendorBusiness("vendor-a", form)).rejects.toThrow("already has a business");
  });
  it("prevents booking writes and constrains manual updates/deletes on both parent and existing type", async () => {
    await expect(
      saveVendorCalendar(
        "vendor-a",
        vendorId,
        { id: "booking", date: "2027-01-01", title: "x", type: "booking" },
        false,
      ),
    ).rejects.toThrow("cannot be changed");
    expect(db.queries).toHaveLength(0);
    db.tables.vendor_calendar_events = [
      { id: "manual", event_date: "2027-01-01", title: "info", event_type: "event" },
    ];
    await saveVendorCalendar(
      "vendor-a",
      vendorId,
      { id: "manual", date: "2027-01-01", title: "info", type: "event" },
      false,
    );
    await deleteVendorCalendar("vendor-a", vendorId, "manual");
    for (const q of db.queries.filter((q) => q.table === "vendor_calendar_events")) {
      expect(q.filters).toContainEqual(["vendor_profile_id", vendorId]);
      expect(q.filters).toContainEqual(["event_type", ["event", "blocked"]]);
    }
  });
  it("discovers through the paginated catalog RPC, never the profile base table", async () => {
    db.rpc.mockResolvedValue({
      data: [{ ...row, contact_name: undefined, phone: undefined, email: undefined }],
      error: null,
    });
    const profiles = await loadVendorCatalog("vendor-a");
    expect(db.rpc).toHaveBeenCalledWith("step119_vendor_catalog", { p_limit: 100, p_offset: 0 });
    expect(db.queries.some((q) => q.table === "vendor_profiles")).toBe(false);
    expect(profiles[0]).toMatchObject({
      cloud: true,
      verified: false,
      reviewCount: 0,
      phone: "",
      email: "",
    });
    expect(profiles[0]).not.toHaveProperty("ownerEmail");
  });
  it("uses date-only availability RPC and propagates errors/malformed responses", async () => {
    db.rpc.mockResolvedValue({ data: ["2027-01-02"], error: null });
    expect(await loadVendorBusyDates("vendor-a", vendorId, "2027-01-02")).toEqual(["2027-01-02"]);
    expect(db.rpc).toHaveBeenCalledWith("step119_vendor_busy_dates", {
      p_vendor_profile_id: vendorId,
      p_from: "2027-01-02",
      p_to: "2027-01-02",
    });
    db.rpc.mockResolvedValue({ data: null, error: { message: "Denied" } });
    await expect(loadVendorBusyDates("vendor-a", vendorId, "2027-01-02")).rejects.toMatchObject({
      message: "Denied",
    });
    db.rpc.mockResolvedValue({ data: [{ title: "Private" }], error: null });
    await expect(loadVendorBusyDates("vendor-a", vendorId, "2027-01-02")).rejects.toThrow(
      "Unexpected availability",
    );
  });
});

describe("portfolio validation and publication", () => {
  it("allows exactly 5 MiB and rejects unsupported/empty/oversized files before upload", async () => {
    expect(() =>
      validateVendorImage(
        new File([new Uint8Array(MAX_VENDOR_IMAGE_BYTES)], "max.png", { type: "image/png" }),
      ),
    ).not.toThrow();
    for (const file of [
      new File(["x"], "x.svg", { type: "image/svg+xml" }),
      new File([], "x.png", { type: "image/png" }),
      new File([new Uint8Array(MAX_VENDOR_IMAGE_BYTES + 1)], "x.png", { type: "image/png" }),
    ]) {
      await expect(uploadVendorImage("vendor-a", vendorId, file, 0)).rejects.toThrow();
    }
    expect(db.upload).not.toHaveBeenCalled();
    expect(db.queries).toHaveLength(0);
  });
  it("uses the business/UUID namespace, never overwrites existing objects, and inserts scoped metadata", async () => {
    db.tables.vendor_portfolio = [
      {
        id: imageId,
        vendor_profile_id: vendorId,
        image_url: "public-url",
        caption: "photo",
        display_order: 0,
      },
    ];
    const file = new File(["photo"], "photo.webp", { type: "image/webp" });
    await uploadVendorImage("vendor-a", vendorId, file, 0);
    expect(db.upload).toHaveBeenCalledWith(`${vendorId}/${imageId}.webp`, file, {
      contentType: "image/webp",
      upsert: false,
    });
    expect(db.queries.find((q) => q.operation === "insert")?.payload).toMatchObject({
      vendor_profile_id: vendorId,
      id: imageId,
      caption: "photo",
    });
  });
  it("reports partial publication failure without blindly deleting a potentially referenced object", async () => {
    db.failures.vendor_portfolio = { message: "Network failure" };
    await expect(
      uploadVendorImage(
        "vendor-a",
        vendorId,
        new File(["photo"], "photo.png", { type: "image/png" }),
        0,
      ),
    ).rejects.toThrow("publication was not confirmed");
    expect(db.remove).not.toHaveBeenCalled();
  });
  it("unpublishes metadata before Storage cleanup and never deletes a foreign URL", async () => {
    db.tables.vendor_portfolio = [
      {
        id: imageId,
        image_url: `https://example.test/storage/v1/object/public/vendor-portfolios/${vendorId}/${imageId}.png`,
      },
    ];
    expect(await removeVendorImage("vendor-a", vendorId, imageId)).toBe(true);
    expect(db.remove).toHaveBeenCalledWith([`${vendorId}/${imageId}.png`]);
    db.remove.mockClear();
    db.tables.vendor_portfolio[0].image_url = "https://foreign.test/other/photo.png";
    expect(await removeVendorImage("vendor-a", vendorId, imageId)).toBe(false);
    expect(db.remove).not.toHaveBeenCalled();
  });
});
