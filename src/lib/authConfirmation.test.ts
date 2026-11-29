import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseConfirmationRedirect } from "./authRedirect";
const api = vi.hoisted(() => ({
  initialize: vi.fn(),
  verify: vi.fn(),
  session: vi.fn(),
  refresh: vi.fn(),
  vendor: vi.fn(),
  clear: vi.fn(),
  redirect: {} as Record<string, unknown>,
}));
vi.mock("./supabase", () => ({
  supabase: {
    auth: { initialize: api.initialize, verifyOtp: api.verify, getSession: api.session },
  },
}));
vi.mock("./authSession", () => ({ refreshAuthSession: api.refresh }));
vi.mock("./vendorService", () => ({ loadOwnVendor: api.vendor }));
vi.mock("./authRedirect", async (original) => ({
  ...(await original<typeof import("./authRedirect")>()),
  captureConfirmationRedirect: () => api.redirect,
  clearConfirmationCredentials: api.clear,
}));
const profile = {
  id: "new-user",
  email: "new@example.test",
  name: "Vendor",
  role: "vendor" as const,
  emailConfirmed: true,
};
beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  sessionStorage.clear();
  api.redirect = { callback: true, implicit: true, type: "signup" };
  api.initialize.mockResolvedValue({ error: null });
  api.session.mockResolvedValue({ data: { session: { user: { id: "new-user" } } }, error: null });
  api.refresh.mockResolvedValue(profile);
});
describe("confirmation link processing", () => {
  it("captures implicit success/error indicators without exposing raw tokens", () => {
    expect(
      parseConfirmationRedirect(
        "https://samanvay.test/auth/confirm#access_token=secret&type=signup",
      ),
    ).toEqual({
      callback: true,
      error: false,
      implicit: true,
      code: false,
      tokenHash: null,
      type: "signup",
    });
    expect(
      parseConfirmationRedirect("https://samanvay.test/auth/confirm#error_code=otp_expired").error,
    ).toBe(true);
  });
  it("lets SDK initialize implicit sessions and completes once across remounts", async () => {
    const { completeEmailConfirmation } = await import("./authConfirmation");
    const one = completeEmailConfirmation();
    const two = completeEmailConfirmation();
    expect(one).toBe(two);
    expect(await one).toEqual({ status: "verified", profile });
    expect(api.initialize).toHaveBeenCalledOnce();
    expect(api.verify).not.toHaveBeenCalled();
    expect(api.clear).toHaveBeenCalledOnce();
  });
  it("verifies a custom email token hash once and handles verified-without-session", async () => {
    api.redirect = { callback: true, tokenHash: "one-use-hash", type: "email" };
    api.verify.mockResolvedValue({ data: { user: null, session: null }, error: null });
    api.refresh.mockResolvedValue(null);
    const { completeEmailConfirmation } = await import("./authConfirmation");
    expect(await completeEmailConfirmation()).toEqual({ status: "signin" });
    expect(api.verify).toHaveBeenCalledWith({ token_hash: "one-use-hash", type: "email" });
  });
  it.each([
    "url-error",
    "sdk-error",
    "expired-hash",
    "pkce",
    "recovery",
    "bare-url",
    "wrong-account",
  ])("does not claim success for %s", async (scenario) => {
    if (scenario === "url-error") api.redirect = { error: true };
    if (scenario === "sdk-error")
      api.initialize.mockResolvedValue({ error: new Error("bad-token") });
    if (scenario === "expired-hash") {
      api.redirect = { tokenHash: "expired", type: "signup" };
      api.verify.mockResolvedValue({ data: {}, error: new Error("expired") });
    }
    if (scenario === "pkce") api.redirect = { code: true };
    if (scenario === "recovery") api.redirect = { implicit: true, type: "recovery" };
    if (scenario === "bare-url") api.redirect = { callback: true };
    if (scenario === "wrong-account")
      api.refresh.mockResolvedValue({ ...profile, id: "another-account" });
    const { completeEmailConfirmation } = await import("./authConfirmation");
    await expect(completeEmailConfirmation()).rejects.toThrow();
    expect(api.clear).toHaveBeenCalledOnce();
  });
  it("uses trusted roles and checks vendor existence without creating a business", async () => {
    const { authenticatedDestination } = await import("./authConfirmation");
    api.vendor.mockResolvedValue(null);
    expect(await authenticatedDestination(profile)).toBe("/vendor/profile");
    api.vendor.mockResolvedValue({ id: "business" });
    expect(await authenticatedDestination(profile)).toBe("/vendor");
    expect(await authenticatedDestination({ ...profile, role: "couple" })).toBe("/app");
    expect(await authenticatedDestination({ ...profile, role: "planner" })).toBe("/planner");
    expect(api.vendor).toHaveBeenCalledTimes(2);
  });
  it("remembers only tab-scoped pending metadata, expires it and never stores a password", async () => {
    const { rememberPendingSignup, readPendingSignup } = await import("./authConfirmation");
    const value = {
      email: profile.email,
      userId: profile.id,
      role: profile.role,
      createdAt: Date.now(),
    };
    rememberPendingSignup(value);
    expect(readPendingSignup()).toEqual(value);
    expect(localStorage.getItem("samanvay-pending-signup")).toBeNull();
    rememberPendingSignup({ ...value, createdAt: Date.now() - 25 * 60 * 60 * 1000 });
    expect(readPendingSignup()).toBeNull();
    rememberPendingSignup(null);
    expect(sessionStorage.getItem("samanvay-pending-signup")).toBeNull();
  });
});
