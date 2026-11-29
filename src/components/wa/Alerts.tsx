import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useWeddingData } from "@/lib/store";
import { computeAlerts, type AlertKind } from "@/lib/logic";
import { cn } from "@/lib/utils";
import { AlertCard } from "./AlertCard";
import { EmptyState, PageHeader } from "./ui";
import { useWorkspace } from "./workspace";

const KINDS: (AlertKind | "All")[] = ["All", "Overdue", "Upcoming Deadline", "Blocked Task", "Vendor Risk"];

export function Alerts() {
  const { weddingId } = useWorkspace();
  const { tasks, vendors } = useWeddingData(weddingId);
  const [kind, setKind] = useState<(typeof KINDS)[number]>("All");
  const all = computeAlerts(tasks, vendors);
  const list = kind === "All" ? all : all.filter((a) => a.kind === kind);
  return (
    <div className="fade-up">
      <PageHeader title="Smart alerts" subtitle="Calculated live from your tasks, deadlines, dependencies and vendor bookings." />
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {KINDS.map((k) => {
          const n = k === "All" ? all.length : all.filter((a) => a.kind === k).length;
          return (
            <button key={k} onClick={() => setKind(k)} className={cn("whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition-colors", kind === k ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>
              {k} <span className="opacity-70">{n}</span>
            </button>
          );
        })}
      </div>
      {list.length === 0 ? <EmptyState icon={ShieldCheck} title="All clear" body="Nothing needs your attention here right now." /> : (
        <div className="grid gap-3 lg:grid-cols-2">{list.map((a) => <AlertCard key={a.id} alert={a} />)}</div>
      )}
    </div>
  );
}
