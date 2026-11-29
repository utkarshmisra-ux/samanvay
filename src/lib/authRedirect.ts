/** Capture before the SDK consumes/clears the implicit-flow fragment. Never log it. */
export interface ConfirmationRedirect {
  callback: boolean;
  error: boolean;
  implicit: boolean;
  code: boolean;
  tokenHash: string | null;
  type: string | null;
}
export function parseConfirmationRedirect(href: string): ConfirmationRedirect {
  const url = new URL(href);
  const hash = new URLSearchParams(url.hash.slice(1));
  const get = (key: string) => hash.get(key) ?? url.searchParams.get(key);
  return {
    callback: url.pathname === "/auth/confirm",
    error: !!(get("error") || get("error_code") || get("error_description")),
    implicit: !!get("access_token"),
    code: !!get("code"),
    tokenHash: get("token_hash"),
    type: get("type"),
  };
}
let captured: ConfirmationRedirect | undefined;
export function captureConfirmationRedirect() {
  if (typeof window !== "undefined") captured ??= parseConfirmationRedirect(window.location.href);
  return captured;
}
export function confirmationRedirectUrl() {
  if (typeof window === "undefined") throw new Error("Please sign up from your browser");
  return new URL("/auth/confirm", window.location.origin).href;
}
export function clearConfirmationCredentials() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  for (const key of [
    "code",
    "token_hash",
    "access_token",
    "refresh_token",
    "expires_in",
    "expires_at",
    "token_type",
    "type",
    "error",
    "error_code",
    "error_description",
  ])
    url.searchParams.delete(key);
  url.hash = "";
  window.history.replaceState(window.history.state, "", url.pathname + url.search);
}
