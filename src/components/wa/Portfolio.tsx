import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AlertTriangle, Briefcase, CalendarClock, ListChecks, MapPin, Plus, Search, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { computeAlerts, progress, riskLevel } from "@/lib/logic";
import { daysUntil, fmt } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCard } from "./AlertCard";
import { Bar, EmptyState, PageHeader, RiskPill, Section, StatCard } from "./ui";

export function Portfolio() {
  const navigate = useNavigate();
  const session = useStore((s) => s.supabaseSession ?? s.session);
  const weddings = useStore((s) => s.weddings).filter((w) => w.owner === "planner");
  const tasks = useStore((s) => s.tasks);
  const vendors = useStore((s) => s.vendors);
  const [q, setQ] = useState("");
  const [risk, setRisk] = useState("all");
  const [when, setWhen] = useState("all");

  const rows = weddings.map((w) => {
    const t = tasks.filter((x) => x.weddingId === w.id);
    const alerts = computeAlerts(t, vendors.filter((v) => v.weddingId === w.id));
    return { w, p: progress(t), alerts, risk: riskLevel(alerts), soon: t.filter((x) => x.status !== "Completed" && daysUntil(x.dueDate) >= 0 && daysUntil(x.dueDate) <= 7).length };
  }).sort((a, b) => a.w.date.localeCompare(b.w.date));

  const list = rows
    .filter((r) => !q || `${r.w.coupleNames} ${r.w.clientName} ${r.w.location}`.toLowerCase().includes(q.toLowerCase()))
    .filter((r) => risk === "all" || r.risk === risk)
    .filter((r) => when === "all" || daysUntil(r.w.date) <= Number(when));
  const allAlerts = rows.flatMap((r) => r.alerts.filter((a) => a.severity === "critical" || a.kind === "Upcoming Deadline").map((a) => ({ a, r })));
  const open = (id: string) => navigate({ to: "/planner/$weddingId", params: { weddingId: id } });

  return (
    <div className="space-y-6 fade-up">
      <PageHeader title={`Welcome back, ${session?.name.split(" ")[0] ?? "there"}.`} subtitle="Here's your wedding portfolio." actions={<Button onClick={() => navigate({ to: "/planner/new" })}><Plus className="size-4" />New client wedding</Button>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active weddings" value={weddings.length} icon={Briefcase} />
        <StatCard label="Pending tasks" value={rows.reduce((s, r) => s + r.p.pending, 0)} icon={ListChecks} />
        <StatCard label="Due this week" value={rows.reduce((s, r) => s + r.soon, 0)} icon={CalendarClock} tone="warning" />
        <StatCard label="At-risk weddings" value={rows.filter((r) => r.risk === "At Risk").length} icon={AlertTriangle} tone="critical" />
      </div>

      <div className="card-surface grid gap-2 p-3 sm:grid-cols-3">
        <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" placeholder="Search weddings" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search weddings" /></div>
        <Select value={risk} onValueChange={setRisk}><SelectTrigger aria-label="Risk"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Any risk</SelectItem><SelectItem value="At Risk">At Risk</SelectItem><SelectItem value="Needs Attention">Needs Attention</SelectItem><SelectItem value="On Track">On Track</SelectItem></SelectContent></Select>
        <Select value={when} onValueChange={setWhen}><SelectTrigger aria-label="Wedding date"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Any date</SelectItem><SelectItem value="60">Within 2 months</SelectItem><SelectItem value="180">Within 6 months</SelectItem><SelectItem value="365">Within a year</SelectItem></SelectContent></Select>
      </div>

      {weddings.length === 0 ? <EmptyState icon={Briefcase} title="No client weddings yet" action={<Button onClick={() => navigate({ to: "/planner/new" })}>Add your first client wedding</Button>} /> :
        list.length === 0 ? <EmptyState icon={Search} title="No weddings match" /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map(({ w, p, risk: r }) => (
            <div key={w.id} className="card-surface flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><p className="text-xs text-muted-foreground">{w.clientName}</p><p className="truncate font-display text-2xl font-semibold">{w.coupleNames}</p></div>
                <RiskPill risk={r} />
              </div>
              <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                <p className="flex items-center gap-1.5"><CalendarClock className="size-4" />{fmt(w.date)} · {daysUntil(w.date)} days</p>
                <p className="flex items-center gap-1.5"><MapPin className="size-4" />{w.location}<Users className="ml-2 size-4" />{w.guests}</p>
              </div>
              <div className="mt-4"><div className="mb-1 flex justify-between text-xs"><span>{p.pct}% planned</span><span className="text-muted-foreground">{p.pending} pending</span></div><Bar pct={p.pct} /></div>
              <Button className="mt-5" variant="outline" onClick={() => open(w.id)}>View wedding</Button>
            </div>
          ))}
        </div>
      )}

      <Section title="Portfolio alerts">
        {allAlerts.length === 0 ? <p className="text-sm text-muted-foreground">No urgent items across your weddings.</p> : (
          <div className="grid gap-3 lg:grid-cols-2">
            {allAlerts.slice(0, 8).map(({ a, r }) => (
              <button key={a.id} className="text-left" onClick={() => open(r.w.id)}><AlertCard alert={a} compact label={r.w.coupleNames} /></button>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
