import { AlertTriangle, CalendarClock, CheckCircle2, ListChecks, MapPin, Sparkles, Store } from "lucide-react";
import { toast } from "sonner";
import { useStore, useWeddingData } from "@/lib/store";
import { computeAlerts, effectiveStatus, progress } from "@/lib/logic";
import { daysUntil, fmt, fmtShort, inr } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertCard } from "./AlertCard";
import { Bar, EmptyState, PriorityPill, ProgressRing, Section, StatCard } from "./ui";
import { useAskAI, useGo, useOpenTask, useWorkspace } from "./workspace";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function Dashboard() {
  const { weddingId, role } = useWorkspace();
  const session = useStore((s) => s.session);
  const { wedding, tasks, vendors } = useWeddingData(weddingId);
  const go = useGo();
  const ask = useAskAI();
  const openTask = useOpenTask();
  if (!wedding) return <EmptyState icon={ListChecks} title="No wedding found" />;

  const p = progress(tasks);
  const alerts = computeAlerts(tasks, vendors);
  const open = tasks.filter((t) => t.status !== "Completed").sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const upcoming = open.slice(0, 6);
  const dueSoon = open.filter((t) => daysUntil(t.dueDate) >= 0 && daysUntil(t.dueDate) <= 14).length;
  const atRisk = open.filter((t) => daysUntil(t.dueDate) < 0 || effectiveStatus(t, tasks) === "Blocked").length;
  const nextActions = open
    .filter((t) => effectiveStatus(t, tasks) !== "Blocked")
    .sort((a, b) => (a.priority === "High" ? -1 : 0) - (b.priority === "High" ? -1 : 0) || a.dueDate.localeCompare(b.dueDate))
    .slice(0, 3);
  const confirmed = vendors.filter((v) => v.status === "Confirmed").length;
  const duePayments = vendors.flatMap((v) => v.payments.filter((x) => x.status === "Pending").map((x) => ({ ...x, vendor: v.name }))).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 3);
  const firstName = role === "couple" ? session?.name.split(" ")[0] : undefined;
  const days = daysUntil(wedding.date);

  
const toggle = async (id: string, done: boolean) => {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;

  try {
    await useStore.getState().upsertTask({
      ...t,
      status: done ? "Completed" : "In Progress",
    });

    toast.success(
      done ? `Completed "${t.title}"` : "Task reopened"
    );
  } catch (error: unknown) {
    console.error("Failed to update task:", error);

    toast.error(
      "Unable to update task. Please try again."
    );
  }
};


  return (
    <div className="space-y-6 fade-up">
      <section className="card-surface overflow-hidden">
        <div className="grid gap-6 p-5 md:grid-cols-[1fr_auto] md:p-8">
          <div>
            <p className="text-sm font-medium text-gold">{role === "planner" ? `Client · ${wedding.clientName ?? wedding.coupleNames}` : wedding.coupleNames}</p>
            <h1 className="mt-1 text-3xl font-semibold md:text-5xl">
              {role === "couple" ? <>{greeting()}, {firstName}! <span className="block text-primary">Your big day is getting closer.</span></> : <>{wedding.coupleNames}<span className="block text-primary">wedding workspace</span></>}
            </h1>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><CalendarClock className="size-4" />{fmt(wedding.date, "EEEE, d MMMM yyyy")}</span>
              <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" />{wedding.location}</span>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-center">
              <p className="font-display text-6xl font-semibold leading-none text-primary">{Math.max(0, days)}</p>
              <p className="mt-1 text-xs uppercase tracking-widest text-muted-foreground">days to go</p>
            </div>
            <ProgressRing pct={p.pct} size={110} label="planned" />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 md:gap-4">
        <StatCard label="Total tasks" value={p.total} icon={ListChecks} />
        <StatCard label="Completed" value={p.done} icon={CheckCircle2} tone="success" hint={`${p.pct}% done`} />
        <StatCard label="Due in 14 days" value={dueSoon} icon={CalendarClock} tone="warning" />
        <StatCard label="At risk / blocked" value={atRisk} icon={AlertTriangle} tone="critical" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Upcoming tasks" className="lg:col-span-2" action={<Button variant="link" size="sm" onClick={() => go("tasks")}>View all</Button>}>
          {upcoming.length === 0 ? <p className="text-sm text-muted-foreground">Everything's done. Enjoy the moment!</p> : (
            <ul className="divide-y">
              {upcoming.map((t) => {
                const d = daysUntil(t.dueDate);
                const st = effectiveStatus(t, tasks);
                return (
                  <li key={t.id} className="flex items-center gap-3 py-3">
                    <Checkbox checked={false} onCheckedChange={(c) => toggle(t.id, !!c)} aria-label={`Complete ${t.title}`} disabled={st === "Blocked"} />
                    <button className="min-w-0 flex-1 text-left" onClick={() => openTask(t.id)}>
                      <p className="truncate font-medium">{t.title}</p>
                      <p className="text-xs text-muted-foreground">{t.owner} · {st === "Blocked" ? "Blocked" : d < 0 ? <span className="text-destructive">{-d}d overdue</span> : `due ${fmtShort(t.dueDate)}`}</p>
                    </button>
                    <PriorityPill priority={t.priority} />
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section title="AI next actions" action={<span className="rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-medium">Demo AI</span>}>
          <div className="space-y-3">
            {nextActions.map((t) => (
              <div key={t.id} className="rounded-lg bg-primary-soft/60 p-3">
                <div className="flex items-center justify-between gap-2"><p className="font-medium">{t.title}</p><PriorityPill priority={t.priority} /></div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {tasks.some((x) => x.dependsOn.includes(t.id)) ? `Unblocks ${tasks.filter((x) => x.dependsOn.includes(t.id)).length} other task(s). ` : ""}
                  Due {fmt(t.dueDate)}.
                </p>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => openTask(t.id)}>View</Button>
                  <Button size="sm" variant="ghost" onClick={() => ask(`What tasks depend on ${t.title}?`)}><Sparkles className="size-3.5" />Ask AI</Button>
                </div>
              </div>
            ))}
            {nextActions.length === 0 && <p className="text-sm text-muted-foreground">No unblocked open tasks.</p>}
          </div>
        </Section>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Smart alerts" className="lg:col-span-2" action={<Button variant="link" size="sm" onClick={() => go("alerts")}>All {alerts.length}</Button>}>
          {alerts.length === 0 ? <p className="text-sm text-muted-foreground">No alerts. You're on track.</p> : (
            <div className="space-y-3">{alerts.slice(0, 3).map((a) => <AlertCard key={a.id} alert={a} />)}</div>
          )}
        </Section>
        <Section title="Vendor snapshot" action={<Button variant="link" size="sm" onClick={() => go("vendors")}>Open</Button>}>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><p className="font-display text-3xl font-semibold">{vendors.length}</p><p className="text-xs text-muted-foreground">Vendors</p></div>
            <div><p className="font-display text-3xl font-semibold text-success">{confirmed}</p><p className="text-xs text-muted-foreground">Confirmed</p></div>
            <div><p className="font-display text-3xl font-semibold text-warning">{vendors.filter((v) => !["Confirmed", "Cancelled"].includes(v.status)).length}</p><p className="text-xs text-muted-foreground">Pending</p></div>
          </div>
          <p className="mb-2 mt-5 text-xs font-medium uppercase tracking-wider text-muted-foreground">Upcoming payments</p>
          {duePayments.length === 0 ? <p className="text-sm text-muted-foreground">No pending payments recorded.</p> : (
            <ul className="space-y-2 text-sm">
              {duePayments.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-2"><span className="truncate">{x.vendor}<span className="block text-xs text-muted-foreground">{fmt(x.dueDate)}</span></span><span className="font-medium">{inr(x.amount)}</span></li>
              ))}
            </ul>
          )}
          {vendors.length === 0 && <Button className="mt-3 w-full" variant="outline" onClick={() => go("vendors")}><Store className="size-4" />Add your first vendor</Button>}
        </Section>
      </div>

      <Section title="Ceremonies">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {wedding.ceremonies.map((c) => {
            const ct = tasks.filter((t) => t.ceremony === c.name);
            const cp = progress(ct);
            return (
              <div key={c.name} className="rounded-xl border bg-gradient-to-b from-gold-soft/50 to-card p-4">
                <p className="font-display text-xl font-semibold">{c.name}</p>
                <p className="text-xs text-muted-foreground">{c.date ? fmt(c.date) : "Date TBD"}</p>
                <Bar pct={cp.pct} className="mt-3" />
                <p className="mt-1.5 text-xs text-muted-foreground">{ct.length ? `${cp.pending} pending of ${cp.total}` : "No tasks yet"}</p>
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
