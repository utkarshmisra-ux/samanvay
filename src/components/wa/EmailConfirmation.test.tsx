import type { ReactNode } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EmailConfirmation } from "./EmailConfirmation";
import { useStore } from "@/lib/store";
const api = vi.hoisted(() => ({ complete: vi.fn(), destination: vi.fn(), navigate: vi.fn() }));
vi.mock("@/lib/authConfirmation", () => ({
  completeEmailConfirmation: api.complete,
  authenticatedDestination: api.destination,
  readPendingSignup: () => null,
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => api.navigate,
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));
const initial = useStore.getInitialState();
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  useStore.setState({ ...initial, ready: true }, true);
});
afterEach(cleanup);
describe("confirmation callback UX", () => {
  it("shows verification in progress and verified success before role navigation", async () => {
    const profile = {
      id: "vendor",
      name: "Vendor",
      email: "v@example.test",
      role: "vendor" as const,
      emailConfirmed: true,
    };
    useStore.getState().setSupabaseSession(profile);
    api.complete.mockResolvedValue({ status: "verified", profile });
    api.destination.mockResolvedValue("/vendor/profile");
    render(<EmailConfirmation />);
    expect(screen.getByRole("status")).toHaveTextContent("Verifying your email");
    expect(await screen.findByText("Email verified successfully")).toBeInTheDocument();
    await waitFor(() =>
      expect(api.navigate).toHaveBeenCalledWith({ to: "/vendor/profile", replace: true }),
    );
  });
  it("shows explicit sign-in guidance when verification succeeds without a session", async () => {
    api.complete.mockResolvedValue({ status: "signin" });
    render(<EmailConfirmation />);
    expect(await screen.findByText("Email verified. Please sign in")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(api.navigate).not.toHaveBeenCalled();
  });
  it("offers sign-in and resend on expired/invalid links without automatic navigation", async () => {
    api.complete.mockRejectedValue(new Error("Expired"));
    render(<EmailConfirmation />);
    expect(await screen.findByRole("alert")).toHaveTextContent("invalid, expired, already used");
    expect(screen.getByRole("button", { name: "Resend confirmation email" })).toBeInTheDocument();
    expect(api.navigate).not.toHaveBeenCalled();
  });
});
