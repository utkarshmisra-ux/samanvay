
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { LogOut, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { useStore, useWeddingData } from "@/lib/store";
import { signOutFromSupabase } from "@/lib/auth";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader, Section } from "./ui";
import { useWorkspace } from "./workspace";

export function Settings() {
  const { role, weddingId } = useWorkspace();

  const session = useStore((s) => s.session);
  const supabaseSession = useStore((s) => s.supabaseSession);

  const { wedding } = useWeddingData(weddingId);
  const [saving, setSaving] = useState(false);

  const navigate = useNavigate();

  // Prefer the authenticated Supabase profile when available.
  const activeSession = supabaseSession ?? session;

  const handleSignOut = async () => {
    try {
      // End the real Supabase authentication session.
      if (supabaseSession) {
        await signOutFromSupabase();
      }

      // Clear local authentication state.
      const store = useStore.getState();

      store.logout();
      store.setSupabaseSession(null);

      toast.success("Signed out successfully");

      await navigate({
        to: "/login",
        replace: true,
      });
    } catch (error) {
      console.error("Sign-out failed:", error);
      toast.error("Unable to sign out. Please try again.");
    }
  };

  const handleResetDemo = () => {
    useStore.getState().resetDemo();

    toast.success("Demo data reset");

    void navigate({
      to: role === "couple" ? "/app" : "/planner",
    });
  };

  const handleSaveWedding = async(
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (!wedding || saving) return;

    const fd = new FormData(e.currentTarget);
    setSaving(true);
try {
    await useStore.getState().updateWedding(wedding.id, {
      coupleNames: String(fd.get("names")),
      date: String(fd.get("date")),
      location: String(fd.get("loc")),
      guests: Number(fd.get("guests")),
      budget: Number(fd.get("budget")),
      ...(role === "planner" ? {
        clientName: String(fd.get("clientName")),
        contactEmail: String(fd.get("contactEmail")),
      } : {}),
    });
    } catch (error) {
  console.error("Failed to save wedding settings:", error);
  toast.error(error instanceof Error ? error.message : "Unable to save wedding settings");
  return;
} finally {
  setSaving(false);
}

    toast.success("Wedding details saved");
  };

  return (
    <div className="max-w-3xl space-y-6 fade-up">
      <PageHeader title="Profile & settings" />

      <Section title="Profile">
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">
              Name
            </dt>
            <dd className="font-medium">
              {activeSession?.name ?? "Not available"}
            </dd>
          </div>

          <div>
            <dt className="text-muted-foreground">
              Email
            </dt>
            <dd className="font-medium break-all">
              {activeSession?.email ?? "Not available"}
            </dd>
          </div>

          <div>
            <dt className="text-muted-foreground">
              Account type
            </dt>
            <dd className="font-medium">
              {activeSession?.role === "planner"
                ? "Wedding Planner"
                : activeSession?.role === "vendor"
                  ? "Vendor"
                  : "Couple"}
            </dd>
          </div>
        </dl>
      </Section>

      {wedding && (
        <Section title="Wedding details">
          <form
            key={wedding.id}
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={handleSaveWedding}
          >
            {role === "planner" && <>
              <div><Label htmlFor="s-client">Client name</Label><Input id="s-client" name="clientName" defaultValue={wedding.clientName} required /></div>
              <div><Label htmlFor="s-email">Contact email (informational)</Label><Input id="s-email" name="contactEmail" type="email" defaultValue={wedding.contactEmail} /></div>
            </>}
            <div>
              <Label htmlFor="s-n">
                Couple names
              </Label>
              <Input
                id="s-n"
                name="names"
                defaultValue={wedding.coupleNames}
                required
              />
            </div>

            <div>
              <Label htmlFor="s-d">
                Wedding date
              </Label>
              <Input
                id="s-d"
                name="date"
                type="date"
                defaultValue={wedding.date}
                required
              />
            </div>

            <div>
              <Label htmlFor="s-l">
                Location
              </Label>
              <Input
                id="s-l"
                name="loc"
                defaultValue={wedding.location}
              />
            </div>

            <div>
              <Label htmlFor="s-g">
                Guests
              </Label>
              <Input
                id="s-g"
                name="guests"
                type="number"
                defaultValue={wedding.guests}
              />
            </div>

            <div>
              <Label htmlFor="s-b">
                Budget (₹)
              </Label>
              <Input
                id="s-b"
                name="budget"
                type="number"
                defaultValue={wedding.budget}
              />
            </div>

            <div className="flex items-end">
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        </Section>
      )}

      <Section title="Demo">
        <p className="mb-4 text-sm text-muted-foreground">
          {supabaseSession
            ? "Wedding details, milestones, tasks, vendor contacts and manual payment records are saved to your cloud account. Assistant conversations remain in this session."
            : "Demo wedding data is stored locally in this browser."}
        </p>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={handleResetDemo}
            disabled={!!supabaseSession}
          >
            <RotateCcw className="size-4" />
            Reset demo data
          </Button>

          <Button
            variant="ghost"
            onClick={() => {
              void handleSignOut();
            }}
          >
            <LogOut className="size-4" />
            Sign out
          </Button>
        </div>
      </Section>
    </div>
  );
}

