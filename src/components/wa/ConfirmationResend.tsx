import { useState } from "react";
import { resendSignupConfirmation } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ConfirmationResend({
  initialEmail = "",
  readOnly = false,
}: {
  initialEmail?: string;
  readOnly?: boolean;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [until, setUntil] = useState(0);
  const resend = async () => {
    if (busy) return;
    if (Date.now() < until) {
      setError(true);
      setMessage("Please wait a minute before requesting another email.");
      return;
    }
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      await resendSignupConfirmation(email);
      setUntil(Date.now() + 60_000);
      setMessage(
        "If this address needs confirmation, a new link has been sent. Check your inbox and spam folder.",
      );
    } catch {
      setError(true);
      setMessage(
        "Unable to resend right now. Please wait a minute and try again, or sign in if you already verified your account.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void resend();
      }}
    >
      <Label htmlFor="confirmation-email">Confirmation email</Label>
      <Input
        id="confirmation-email"
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        disabled={busy}
        readOnly={readOnly}
        autoComplete="email"
      />
      <Button type="submit" variant="outline" disabled={busy}>
        {busy ? "Sending…" : "Resend confirmation email"}
      </Button>
      {message && (
        <p role={error ? "alert" : "status"} className="text-sm">
          {message}
        </p>
      )}
    </form>
  );
}
