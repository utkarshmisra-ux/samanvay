import { beforeEach, describe, expect, it, vi } from "vitest";
const api = vi.hoisted(() => ({ initialize: vi.fn(), verify: vi.fn(), user: vi.fn(), update: vi.fn(), signout: vi.fn(), capture: vi.fn(), clear: vi.fn() }));
vi.mock("./supabase", () => ({ supabase: { auth: { initialize: api.initialize, verifyOtp: api.verify, getUser: api.user, updateUser: api.update, signOut: api.signout } } }));
vi.mock("./authRedirect", () => ({ captureConfirmationRedirect: api.capture, clearConfirmationCredentials: api.clear }));
beforeEach(() => {
  vi.resetModules(); vi.resetAllMocks();
  api.capture.mockReturnValue({ type: "recovery", implicit: true });
  api.initialize.mockResolvedValue({ error: null });
  api.verify.mockResolvedValue({ error: null });
  api.user.mockResolvedValue({ data: { user: { id: "owner-a" } }, error: null });
  api.update.mockResolvedValue({ error: null });
  api.signout.mockResolvedValue({ error: null });
});
describe("password recovery", () => {
  it("initializes once, clears URL credentials and updates only the verified user's password", async () => {
    const recovery = await import("./passwordRecovery");
    await Promise.all([recovery.beginPasswordRecovery(), recovery.beginPasswordRecovery()]);
    expect(api.initialize).toHaveBeenCalledOnce();
    expect(api.clear).toHaveBeenCalledOnce();
    await recovery.saveRecoveredPassword("new-password-123");
    expect(api.update).toHaveBeenCalledWith({ password: "new-password-123" });
    expect(api.signout).toHaveBeenCalledWith({ scope: "local" });
    await expect(recovery.saveRecoveredPassword("new-password-456")).rejects.toThrow("valid password reset link");
  });
  it("cannot treat an ordinary signup/session as recovery", async () => {
    api.capture.mockReturnValue({ type: "signup", implicit: true });
    const recovery = await import("./passwordRecovery");
    await expect(recovery.beginPasswordRecovery()).rejects.toThrow("reset link");
    await expect(recovery.saveRecoveredPassword("new-password-123")).rejects.toThrow();
    expect(api.update).not.toHaveBeenCalled();
  });
  it("verifies token hashes and refuses expired links", async () => {
    api.capture.mockReturnValue({ type: "recovery", tokenHash: "private-token" });
    api.verify.mockResolvedValue({ error: new Error("expired") });
    const recovery = await import("./passwordRecovery");
    await expect(recovery.beginPasswordRecovery()).rejects.toThrow("expired");
    expect(api.verify).toHaveBeenCalledWith({ token_hash: "private-token", type: "recovery" });
    expect(api.clear).toHaveBeenCalledOnce();
    expect(api.update).not.toHaveBeenCalled();
  });
  it("rejects account switches before password mutation", async () => {
    const recovery = await import("./passwordRecovery");
    await recovery.beginPasswordRecovery();
    api.user.mockResolvedValue({ data: { user: { id: "other-user" } }, error: null });
    await expect(recovery.saveRecoveredPassword("new-password-123")).rejects.toThrow("session changed");
    expect(api.update).not.toHaveBeenCalled();
  });
});
