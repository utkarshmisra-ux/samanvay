import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startAuthSessionSync, refreshAuthSession } from "./authSession";
import { useStore } from "./store";
const api = vi.hoisted(() => ({
  restore: vi.fn(),
  subscribe: vi.fn(),
  unsubscribe: vi.fn(),
  event: undefined as
    ((event: string, session: { user: { id: string } } | null) => void) | undefined,
}));
vi.mock("./auth", () => ({ restoreSupabaseSession: api.restore }));
vi.mock("./supabase", () => ({
  supabase: {
    auth: {
      onAuthStateChange: (callback: typeof api.event) => {
        api.subscribe();
        api.event = callback;
        return { data: { subscription: { unsubscribe: api.unsubscribe } } };
      },
    },
  },
}));
const initial = useStore.getInitialState();
const profile = {
  id: "vendor-a",
  email: "vendor@example.test",
  name: "Vendor",
  role: "vendor" as const,
  emailConfirmed: true,
};
let stops: (() => void)[] = [];
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  useStore.setState(initial, true);
  api.restore.mockResolvedValue(null);
});
afterEach(() => {
  stops.forEach((stop) => stop());
  stops = [];
});
const start = () => {
  const stop = startAuthSessionSync();
  stops.push(stop);
  return stop;
};
describe("single root authentication lifecycle", () => {
  it("deduplicates listeners and concurrent restore reads and removes listeners on final cleanup", async () => {
    const first = start();
    const second = start();
    expect(api.subscribe).toHaveBeenCalledOnce();
    const one = refreshAuthSession();
    expect(refreshAuthSession()).toBe(one);
    await one;
    first();
    expect(api.unsubscribe).not.toHaveBeenCalled();
    second();
    expect(api.unsubscribe).toHaveBeenCalledOnce();
  });
  it("defers Auth APIs out of callbacks, syncs cross-tab sign-in and clears state on sign-out", async () => {
    start();
    api.restore.mockResolvedValue(profile);
    api.event!("SIGNED_IN", { user: { id: profile.id } });
    expect(api.restore).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(useStore.getState().supabaseSession).toEqual(profile));
    api.event!("SIGNED_OUT", null);
    expect(useStore.getState().supabaseSession).toBeNull();
  });
  it("refreshes on browser visibility/focus with no second subscription", async () => {
    start();
    await vi.waitFor(() => expect(api.restore).toHaveBeenCalled());
    api.restore.mockResolvedValue(profile);
    window.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect(useStore.getState().supabaseSession).toEqual(profile));
    expect(api.subscribe).toHaveBeenCalledOnce();
  });
  it("does not commit a late restore after sign-out", async () => {
    start();
    let resolve!: (value: typeof profile) => void;
    api.restore.mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    const pending = refreshAuthSession();
    api.event!("SIGNED_OUT", null);
    api.restore.mockResolvedValue(null);
    resolve(profile);
    expect(await pending).toBeNull();
    expect(useStore.getState().supabaseSession).toBeNull();
  });
});
