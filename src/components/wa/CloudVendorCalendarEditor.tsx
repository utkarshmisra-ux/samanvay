import { useState } from "react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import type { VendorCalendarEntry, VendorProfile } from "@/lib/types";
import {
  deleteVendorCalendar,
  saveVendorCalendar,
  vendorError,
  withVendorCalendar,
} from "@/lib/vendorService";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CloudVendorCalendarEditor({
  profile,
  date,
}: {
  profile: VendorProfile;
  date: string;
}) {
  const session = useStore((s) => s.supabaseSession);
  const [entry, setEntry] = useState<VendorCalendarEntry>({
    id: "",
    date,
    title: "",
    type: "event",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mutate = async (remove = false) => {
    if (!session || busy) return;
    setBusy(true);
    setError("");
    try {
      const saved = remove
        ? (await deleteVendorCalendar(session.id, profile.id, entry.id), null)
        : await saveVendorCalendar(session.id, profile.id, entry, !entry.id);
      const latest = useStore.getState().cloudVendor;
      if (!latest || latest.id !== profile.id)
        throw new Error("Business changed; reload your calendar");
      const entries = (latest.calendarEntries ?? []).filter((e) => e.id !== entry.id);
      useStore
        .getState()
        .setCloudVendor(withVendorCalendar(latest, saved ? [...entries, saved] : entries), session);
      setEntry({ id: "", date, title: "", type: "event" });
      toast.success(remove ? "Calendar entry deleted" : "Calendar entry saved");
    } catch (e) {
      setError(vendorError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3 text-sm">
      {(profile.calendarEntries ?? [])
        .filter((e) => e.date === date)
        .map((e) => (
          <div key={e.id} className="rounded border p-2">
            <p>
              {e.title || e.type} · {e.type}
            </p>
            {e.type === "booking" ? (
              <p className="text-xs text-muted-foreground">Booking record · read only</p>
            ) : (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => setEntry(e)}>
                Edit
              </Button>
            )}
          </div>
        ))}
      <p className="text-xs text-muted-foreground">
        Informational events do not block availability. Blocked dates do.
      </p>
      <Label htmlFor="cloud-event-date">Date</Label>
      <Input
        id="cloud-event-date"
        type="date"
        disabled={busy}
        value={entry.date}
        onChange={(e) => setEntry({ ...entry, date: e.target.value })}
      />
      <Label htmlFor="cloud-event-type">Type</Label>
      <select
        id="cloud-event-type"
        className="w-full rounded border p-2"
        disabled={busy}
        value={entry.type}
        onChange={(e) => setEntry({ ...entry, type: e.target.value as "event" | "blocked" })}
      >
        <option value="event">Informational event</option>
        <option value="blocked">Blocked date</option>
      </select>
      <Label htmlFor="cloud-event-title">Private title</Label>
      <Input
        id="cloud-event-title"
        disabled={busy}
        value={entry.title}
        onChange={(e) => setEntry({ ...entry, title: e.target.value })}
      />
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <Button
        disabled={busy || !entry.date || (entry.type === "event" && !entry.title.trim())}
        onClick={() => void mutate()}
      >
        Save {entry.id ? "changes" : "entry"}
      </Button>
      {entry.id && (
        <>
          <Button variant="destructive" disabled={busy} onClick={() => void mutate(true)}>
            Delete entry
          </Button>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => setEntry({ id: "", date, title: "", type: "event" })}
          >
            Cancel edit
          </Button>
        </>
      )}
    </div>
  );
}
