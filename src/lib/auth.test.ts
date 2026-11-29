import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getAuthenticatedProfile,
  signInWithSupabase,
  signOutFromSupabase,
  signUpWithSupabase,
  requestPasswordReset,
} from "./auth";

const api = vi.hoisted(() => ({
  signUp: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  getUser: vi.fn(),
  profile: vi.fn(),
  from: vi.fn(),
  eq: vi.fn(),
  reset: vi.fn(),
}));
vi.mock("./supabase", () => ({
  supabase: {
    auth: {
      signUp: api.signUp,
      signInWithPassword: api.signIn,
      signOut: api.signOut,
      getUser: api.getUser,
      resetPasswordForEmail: api.reset,
    },
    from: api.from,
  },
}));

beforeEach(() => {
  vi.resetAllMocks();
  api.signUp.mockResolvedValue({ data: { user: { id: "new-user" }, session: null }, error: null });
  api.from.mockReturnValue({ select: () => ({ eq: api.eq }) });
  api.eq.mockReturnValue({ single: api.profile });
  api.getUser.mockResolvedValue({
    data: { user: { id: "user-id", email: "user@example.com" } },
    error: null,
  });
});

describe("Supabase authentication", () => {
  it("sends an actual recovery request to this application's recovery callback", async () => {
    api.reset.mockResolvedValue({ error: null });
    await requestPasswordReset(" user@example.com ");
    expect(api.reset).toHaveBeenCalledWith("user@example.com", { redirectTo: `${window.location.origin}/auth/reset-password` });
    api.reset.mockResolvedValue({ error: new Error("Email rate limit") });
    await expect(requestPasswordReset("user@example.com")).rejects.toThrow("Email rate limit");
  });
  it.each(["couple", "planner", "vendor"] as const)(
    "sends %s signup intent as metadata without writing profiles",
    async (role) => {
      await signUpWithSupabase({
        name: " New User ",
        email: " new@example.com ",
        password: "secret123",
        role,
      });
      expect(api.signUp).toHaveBeenCalledWith({
        email: "new@example.com",
        password: "secret123",
        options: {
          data: { full_name: "New User", role },
          emailRedirectTo: `${window.location.origin}/auth/confirm`,
        },
      });
      expect(api.from).not.toHaveBeenCalled();
    },
  );

  it("propagates actual Supabase signup errors", async () => {
    const error = new Error("User already registered");
    api.signUp.mockResolvedValue({ data: null, error });
    await expect(
      signUpWithSupabase({
        name: "New",
        email: "new@example.com",
        password: "secret123",
        role: "planner",
      }),
    ).rejects.toBe(error);
  });

  it("returns confirmation-required responses without fetching another account's profile", async () => {
    const result = await signUpWithSupabase({
      name: "New",
      email: "new@example.com",
      password: "secret123",
      role: "planner",
    });
    expect(result.session).toBeNull();
    expect(api.getUser).not.toHaveBeenCalled();
  });

  it("uses the database role, not user metadata, for authenticated profiles", async () => {
    api.profile.mockResolvedValue({
      data: { id: "user-id", full_name: "Name", role: "planner" },
      error: null,
    });
    expect(await getAuthenticatedProfile()).toMatchObject({ id: "user-id", role: "planner" });
    expect(api.eq).toHaveBeenCalledWith("id", "user-id");
    api.profile.mockResolvedValue({ data: { id: "user-id", role: "admin" }, error: null });
    await expect(getAuthenticatedProfile()).rejects.toThrow("invalid role");
  });

  it("preserves password login and sign-out calls", async () => {
    api.signIn.mockResolvedValue({ data: { session: {} }, error: null });
    api.signOut.mockResolvedValue({ error: null });
    await signInWithSupabase(" user@example.com ", "secret123");
    expect(api.signIn).toHaveBeenCalledWith({ email: "user@example.com", password: "secret123" });
    await signOutFromSupabase();
    expect(api.signOut).toHaveBeenCalledOnce();
  });
});
