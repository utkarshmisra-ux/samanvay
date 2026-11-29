import { makeMarketSeed } from "@/lib/marketSeed";
import type { ReactNode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VendorCloudWorkspace } from "./VendorCloudWorkspace";
import { VendorShell, useMyProfile } from "./VendorPortal";
import { CloudVendorCalendarEditor } from "./CloudVendorCalendarEditor";
import { useVendorCatalog } from "./useVendorCatalog";
import { useStore } from "@/lib/store";
import { makeSeed } from "@/lib/seed";
const api = vi.hoisted(() => ({
  load: vi.fn(),
  catalog: vi.fn(),
  dates: vi.fn(),
  save: vi.fn(),
  remove: vi.fn(),
  signout: vi.fn(),
  navigate: vi.fn(),
}));
vi.mock("@/lib/vendorService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/vendorService")>()),
  loadOwnVendor: api.load,
  loadVendorCatalog: api.catalog,
  loadVendorBusyDates: api.dates,
  saveVendorCalendar: api.save,
  deleteVendorCalendar: api.remove,
}));
vi.mock("@/lib/auth", () => ({ signOutFromSupabase: api.signout }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => api.navigate,
  useLocation: () => ({ pathname: "/vendor/profile" }),
  Link: ({ children, to, ...props }: { children: ReactNode; to: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));
const initial = useStore.getInitialState();
const weddings = makeSeed();
const demo = { ...weddings, ...makeMarketSeed(weddings.weddings) };
const account = {
  id: "vendor-a",
  name: "Owner",
  email: "cloud@example.test",
  role: "vendor" as const,
};
const profile = {
  ...demo.vendorProfiles[0],
  cloud: true,
  id: "business",
  calendarEntries: [],
  events: [],
  blockedDates: [],
};
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  useStore.setState({ ...initial, ...demo, ready: true, supabaseAuthReady: true }, true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("vendor cloud loading and authentication", () => {
  it("does not choose an ownerless demo business without a local session", () => {
    const { result } = renderHook(() => useMyProfile());
    expect(result.current).toBeUndefined();
  });
  it("keeps demo rendering independent of cloud services", () => {
    render(
      <VendorCloudWorkspace>
        <span>Demo workspace</span>
      </VendorCloudWorkspace>,
    );
    expect(screen.getByText("Demo workspace")).toBeInTheDocument();
    expect(api.load).not.toHaveBeenCalled();
  });
  it("distinguishes loading errors from onboarding and retries successfully", async () => {
    useStore.getState().setSupabaseSession(account);
    api.load.mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce(null);
    render(
      <VendorCloudWorkspace>
        <span>Onboarding form</span>
      </VendorCloudWorkspace>,
    );
    expect(screen.queryByText("Onboarding form")).not.toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("Offline");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Onboarding form")).toBeInTheDocument();
    expect(useStore.getState().cloudVendor).toBeNull();
  });
  it("loads an existing business and prevents a late response crossing account boundaries", async () => {
    useStore.getState().setSupabaseSession(account);
    let resolve!: (value: typeof profile) => void;
    api.load
      .mockImplementationOnce(
        () =>
          new Promise((r) => {
            resolve = r;
          }),
      )
      .mockResolvedValueOnce(null);
    render(
      <VendorCloudWorkspace>
        <span>Workspace</span>
      </VendorCloudWorkspace>,
    );
    act(() => useStore.getState().setSupabaseSession({ ...account, id: "vendor-b" }));
    await act(async () => {
      resolve(profile);
    });
    await screen.findByText("Workspace");
    expect(useStore.getState().cloudVendor).toBeNull();
  });
  it("ends the actual Supabase session before clearing cloud state and hides reset", async () => {
    useStore.getState().setSupabaseSession(account);
    api.signout.mockResolvedValue(undefined);
    render(
      <VendorShell>
        <span>Profile editor</span>
      </VendorShell>,
    );
    expect(screen.queryByText("Reset demo data")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sign out Owner" }));
    await waitFor(() => expect(useStore.getState().supabaseSession).toBeNull());
    expect(api.signout).toHaveBeenCalledOnce();
  });
  it("keeps the workspace on failed sign-out", async () => {
    useStore.getState().setSupabaseSession(account);
    api.signout.mockRejectedValue(new Error("Offline"));
    render(
      <VendorShell>
        <span>Profile editor</span>
      </VendorShell>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Sign out Owner" }));
    await waitFor(() => expect(api.signout).toHaveBeenCalled());
    expect(useStore.getState().supabaseSession).toBe(account);
  });
});
describe("calendar and shopper discovery", () => {
  it("saves informational events and exposes booking records as read-only", async () => {
    useStore.getState().setSupabaseSession(account);
    const own = {
      ...profile,
      calendarEntries: [
        { id: "booking", date: "2027-01-01", title: "Reserved", type: "booking" as const },
      ],
    };
    useStore.getState().setCloudVendor(own, account);
    api.save.mockResolvedValue({
      id: "event",
      date: "2027-01-01",
      title: "Meeting",
      type: "event",
    });
    render(<CloudVendorCalendarEditor profile={own} date="2027-01-01" />);
    expect(screen.getByText("Booking record · read only")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Private title"), { target: { value: "Meeting" } });
    fireEvent.click(screen.getByRole("button", { name: "Save entry" }));
    await waitFor(() => expect(useStore.getState().cloudVendor?.events).toHaveLength(1));
    expect(useStore.getState().cloudVendor?.blockedDates).toEqual([]);
  });
  it("never considers failed availability reads to be available and can retry", async () => {
    const shopper = { ...account, role: "planner" as const };
    useStore.getState().setSupabaseSession(shopper);
    api.catalog.mockResolvedValue([profile]);
    api.dates
      .mockRejectedValueOnce(new Error("Availability unavailable"))
      .mockResolvedValueOnce(["2027-01-01"]);
    const { result } = renderHook(() => useVendorCatalog("2027-01-01"));
    await waitFor(() => expect(result.current.error).toBe("Availability unavailable"));
    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeUndefined();
    expect(result.current.busy.has("business")).toBe(true);
  });
  it("never substitutes demo vendors when the cloud catalog fails", async () => {
    useStore.getState().setSupabaseSession({ ...account, role: "couple" });
    api.catalog.mockRejectedValue(new Error("Catalog denied"));
    const { result } = renderHook(() => useVendorCatalog(""));
    await waitFor(() => expect(result.current.error).toBe("Catalog denied"));
    expect(useStore.getState().vendorProfiles).toEqual([]);
  });
});
