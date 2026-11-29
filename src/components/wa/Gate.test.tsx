import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { Gate } from "./Gate";
import { useStore } from "@/lib/store";
const api = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => api.navigate }));
const account = { id: "cloud-a", name: "Cloud", email: "a@example.test", role: "couple" as const, emailConfirmed: true };
beforeEach(() => {
  vi.clearAllMocks();
  useStore.setState({ ...useStore.getInitialState(), ready: true, supabaseAuthReady: true, supabaseSession: account }, true);
});
afterEach(cleanup);
it("renders an authorized workspace", () => {
  render(<Gate role="couple"><div>Protected workspace</div></Gate>);
  expect(screen.getByText("Protected workspace")).toBeInTheDocument();
});
it("redirects a cloud account to its own dashboard instead of exposing another role", async () => {
  render(<Gate role="planner"><div>Protected workspace</div></Gate>);
  await waitFor(() => expect(api.navigate).toHaveBeenCalledWith({ to: "/app", replace: true }));
  expect(screen.queryByText("Protected workspace")).not.toBeInTheDocument();
});
it("does not grant access from a demo role when a different cloud role is active", async () => {
  useStore.setState({ session: { name: "Local", email: "demo@example.test", role: "vendor" } });
  render(<Gate role="vendor"><div>Protected workspace</div></Gate>);
  await waitFor(() => expect(api.navigate).toHaveBeenCalledWith({ to: "/app", replace: true }));
  expect(screen.queryByText("Protected workspace")).not.toBeInTheDocument();
});
it("holds protected content until restoration and rejects an unconfirmed cloud account", async () => {
  useStore.setState({ supabaseAuthReady: false });
  const view = render(<Gate role="couple"><div>Protected workspace</div></Gate>);
  expect(api.navigate).not.toHaveBeenCalled();
  expect(screen.queryByText("Protected workspace")).not.toBeInTheDocument();
  view.unmount();
  useStore.setState({ supabaseAuthReady: true, supabaseSession: { ...account, emailConfirmed: false } });
  render(<Gate role="couple"><div>Protected workspace</div></Gate>);
  await waitFor(() => expect(api.navigate).toHaveBeenCalledWith({ to: "/login", replace: true }));
});
