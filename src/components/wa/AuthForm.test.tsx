import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthForm } from "./AuthForm";
import { useStore } from "@/lib/store";
import { DEMO_USERS, makeSeed } from "@/lib/seed";
import type { Role } from "@/lib/types";

const api = vi.hoisted(() => ({
  configured: true,
  signup: vi.fn(),
  signin: vi.fn(),
  signout: vi.fn(),
  profile: vi.fn(),
  resend: vi.fn(),
  vendor: vi.fn(),
  navigate: vi.fn(),
  reset: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => api.navigate,
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock("@/lib/supabase", () => ({
  get isSupabaseConfigured() {
    return api.configured;
  },
  supabase: null,
}));
vi.mock("@/lib/auth", () => ({
  signUpWithSupabase: api.signup,
  resendSignupConfirmation: api.resend,
  signInWithSupabase: api.signin,
  signOutFromSupabase: api.signout,
  getAuthenticatedProfile: api.profile,
  requestPasswordReset: api.reset,
}));

vi.mock("@/lib/vendorService", () => ({ loadOwnVendor: api.vendor }));

const initial = useStore.getInitialState();
const existingCouple = {
  id: "existing-couple",
  role: "couple" as const,
  email: "couple@example.com",
  name: "Existing Couple",
};
const newProfile = (role: Role) => ({
  id: "new-user",
  role,
  email: "new@example.com",
  name: "New User",
});

beforeEach(() => {
  vi.resetAllMocks();
  api.configured = true;
  api.vendor.mockResolvedValue(null);
  localStorage.clear();
  sessionStorage.clear();
  useStore.setState({ ...initial, ...makeSeed(), ready: true, supabaseAuthReady: true }, true);
  api.signup.mockResolvedValue({ user: { id: "new-user" }, session: { user: { id: "new-user" } } });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("routes login when session synchronization already restored the same account", async () => {
  useStore.getState().setSupabaseSession(newProfile("couple"));
  api.profile.mockResolvedValue(newProfile("couple"));
  render(<AuthForm mode="login" />);
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "new@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret123" } });
  fireEvent.click(screen.getByRole("button", { name: "Log in" }));
  await waitFor(() => expect(api.navigate).toHaveBeenCalledWith({ to: "/app" }));
});

it("requests password recovery and shows success only after the request succeeds", async () => {
  api.reset.mockResolvedValue(undefined);
  render(<AuthForm mode="login" />);
  fireEvent.click(screen.getByRole("button", { name: "Forgot password?" }));
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "new@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
  await waitFor(() => expect(api.reset).toHaveBeenCalledWith("new@example.com"));
  expect(await screen.findByText(/If an account exists for that email/)).toBeInTheDocument();
});

function fillSignup(email = "new@example.com") {
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "New User" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret123" } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "secret123" } });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
}

describe("signup authentication paths", () => {
  it("distinguishes a local duplicate from an active cloud-session guard", async () => {
    api.configured = false;
    render(<AuthForm mode="signup" initialRole="planner" />);
    fillSignup(DEMO_USERS[0].email);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A local demo account with this email already exists",
    );
    useStore.getState().setSupabaseSession(existingCouple);
    expect(() =>
      useStore.getState().signup({
        name: "New",
        email: "different@example.com",
        password: "secret123",
        role: "planner",
      }),
    ).toThrow("Sign out of your cloud account");
    expect(api.signup).not.toHaveBeenCalled();
  });

  it("registers a planner while a different Couple account is signed in", async () => {
    useStore.getState().setSupabaseSession(existingCouple);
    const localSignup = vi.spyOn(useStore.getState(), "signup");
    api.profile.mockResolvedValue(newProfile("planner"));
    render(<AuthForm mode="signup" initialRole="planner" />);
    fillSignup();
    await waitFor(() => expect(api.navigate).toHaveBeenCalledWith({ to: "/planner" }));
    expect(localSignup).not.toHaveBeenCalled();
    expect(api.signup).toHaveBeenCalledWith(
      expect.objectContaining({ email: "new@example.com", role: "planner" }),
    );
    expect(useStore.getState().supabaseSession?.id).toBe("new-user");
    expect(screen.queryByText(/email already exists/)).not.toBeInTheDocument();
    expect(useStore.getState().users.some((u) => u.email === "new@example.com")).toBe(false);
  });

  it.each(["couple", "planner", "vendor"] as const)(
    "registers %s through Supabase even when the email matches a local demo record",
    async (role) => {
      api.profile.mockResolvedValue(newProfile(role));
      render(<AuthForm mode="signup" initialRole={role} />);
      fillSignup(DEMO_USERS[0].email);
      const to = role === "couple" ? "/app" : role === "planner" ? "/planner" : "/vendor/profile";
      await waitFor(() => expect(api.navigate).toHaveBeenCalledWith({ to }));
      expect(api.signup).toHaveBeenCalledWith(expect.objectContaining({ role }));
    },
  );

  it("shows email confirmation without using an existing cloud session or loading its profile", async () => {
    useStore.getState().setSupabaseSession(existingCouple);
    api.signup.mockResolvedValue({ user: { id: "new-user" }, session: null });
    render(<AuthForm mode="signup" initialRole="planner" />);
    fillSignup();
    expect(await screen.findByRole("status")).toHaveTextContent("Check your email");
    expect(api.profile).not.toHaveBeenCalled();
    expect(api.navigate).not.toHaveBeenCalled();
    expect(useStore.getState().supabaseSession).toEqual(existingCouple);
  });

  it("shows the Supabase error without a local signup fallback", async () => {
    api.signup.mockRejectedValue(new Error("User already registered"));
    const localSignup = vi.spyOn(useStore.getState(), "signup");
    render(<AuthForm mode="signup" initialRole="planner" />);
    fillSignup();
    expect(await screen.findByRole("alert")).toHaveTextContent("User already registered");
    expect(localSignup).not.toHaveBeenCalled();
    expect(api.navigate).not.toHaveBeenCalled();
  });

  it("does not grant a selected planner role when the trigger returns a couple profile", async () => {
    useStore.getState().setSupabaseSession(existingCouple);
    api.profile.mockResolvedValue(newProfile("couple"));
    render(<AuthForm mode="signup" initialRole="planner" />);
    fillSignup();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "signup profile trigger needs inspection",
    );
    expect(useStore.getState().supabaseSession).toBeNull();
    expect(api.navigate).not.toHaveBeenCalled();
  });

  it("preserves local demo signup and login when Supabase is unconfigured", async () => {
    api.configured = false;
    const { unmount } = render(<AuthForm mode="signup" initialRole="planner" />);
    fillSignup();
    await waitFor(() => expect(api.navigate).toHaveBeenCalledWith({ to: "/planner" }));
    expect(useStore.getState().session?.role).toBe("planner");
    expect(api.signup).not.toHaveBeenCalled();
    unmount();
    useStore.getState().logout();
    api.navigate.mockClear();
    render(<AuthForm mode="login" />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "new@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(api.navigate).toHaveBeenCalledWith({ to: "/planner" }));
    expect(api.signin).not.toHaveBeenCalled();
  });

  it.each(["couple", "planner", "vendor"] as const)(
    "preserves configured %s password login",
    async (role) => {
      api.profile.mockResolvedValue(newProfile(role));
      render(<AuthForm mode="login" />);
      fireEvent.change(screen.getByLabelText("Email"), { target: { value: "new@example.com" } });
      fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret123" } });
      fireEvent.click(screen.getByRole("button", { name: "Log in" }));
      await waitFor(() => expect(api.navigate).toHaveBeenCalled());
      expect(api.signin).toHaveBeenCalledWith("new@example.com", "secret123");
      expect(useStore.getState().supabaseSession?.role).toBe(role);
      expect(api.signup).not.toHaveBeenCalled();
    },
  );

  it("can enter demo mode from a cloud session without cloud signup", async () => {
    useStore.getState().setSupabaseSession(existingCouple);
    render(<AuthForm mode="signup" />);
    fireEvent.click(screen.getByRole("button", { name: /Planner ·/ }));
    await waitFor(() => expect(api.signout).toHaveBeenCalledOnce());
    expect(useStore.getState().supabaseSession).toBeNull();
    expect(useStore.getState().session?.role).toBe("planner");
    expect(api.signup).not.toHaveBeenCalled();
  });
});

describe("email confirmation waiting screen", () => {
  it("replaces signup fields with an explicit waiting state, persists it per-tab, and resends safely", async () => {
    api.signup.mockResolvedValue({ user: { id: "new-user" }, session: null });
    api.resend.mockResolvedValue(undefined);
    const { unmount } = render(<AuthForm mode="signup" initialRole="vendor" />);
    fillSignup();
    expect(
      await screen.findByRole("heading", { name: "Check your email to verify your account" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    expect(sessionStorage.getItem("samanvay-pending-signup")).not.toContain("secret123");
    fireEvent.click(screen.getByRole("button", { name: "Resend confirmation email" }));
    await screen.findByText(/If this address needs confirmation/);
    expect(api.resend).toHaveBeenCalledWith("new@example.com");
    fireEvent.click(screen.getByRole("button", { name: "Resend confirmation email" }));
    expect(api.resend).toHaveBeenCalledOnce();
    unmount();
    render(<AuthForm mode="signup" initialRole="vendor" />);
    expect(
      await screen.findByRole("heading", { name: "Check your email to verify your account" }),
    ).toBeInTheDocument();
  });
  it.each([false, true])(
    "routes a matching confirmed vendor to the right workspace (existing=%s)",
    async (existing) => {
      api.signup.mockResolvedValue({ user: { id: "new-user" }, session: null });
      api.vendor.mockResolvedValue(existing ? { id: "business" } : null);
      render(<AuthForm mode="signup" initialRole="vendor" />);
      fillSignup();
      await screen.findByRole("heading", { name: "Check your email to verify your account" });
      act(() =>
        useStore.getState().setSupabaseSession({ ...newProfile("vendor"), emailConfirmed: true }),
      );
      await waitFor(() =>
        expect(api.navigate).toHaveBeenCalledWith({
          to: existing ? "/vendor" : "/vendor/profile",
          replace: true,
        }),
      );
      expect(sessionStorage.getItem("samanvay-pending-signup")).toBeNull();
    },
  );
  it("does not treat another authenticated account as the pending user's verification", async () => {
    api.signup.mockResolvedValue({ user: { id: "new-user" }, session: null });
    render(<AuthForm mode="signup" initialRole="vendor" />);
    fillSignup();
    await screen.findByRole("heading", { name: "Check your email to verify your account" });
    act(() =>
      useStore.getState().setSupabaseSession({
        ...newProfile("vendor"),
        id: "different-user",
        emailConfirmed: true,
      }),
    );
    expect(api.navigate).not.toHaveBeenCalled();
    expect(api.vendor).not.toHaveBeenCalled();
  });
});
