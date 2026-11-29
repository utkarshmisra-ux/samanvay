import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BookingStatus, Priority, TaskStatus } from "@/lib/types";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="relative grid size-9 place-items-center rounded-full bg-primary text-primary-foreground">
        <svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="9" cy="12" r="5" />
          <circle cx="15" cy="12" r="5" />
        </svg>
      </span>
      <span className="font-display text-3xl font-semibold italic leading-none tracking-tight">Samanvay</span>
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, tone = "primary", hint }: { label: string; value: ReactNode; icon: LucideIcon; tone?: "primary" | "success" | "warning" | "critical"; hint?: string }) {
  const tones = {
    primary: "bg-primary-soft text-primary",
    success: "bg-success-soft text-success",
    warning: "bg-warning-soft text-warning",
    critical: "bg-destructive-soft text-destructive",
  };
  return (
    <div className="card-surface p-4 md:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        <span className={cn("grid size-8 place-items-center rounded-lg", tones[tone])}><Icon className="size-4" /></span>
      </div>
      <p className="mt-2 font-display text-3xl font-semibold md:text-4xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ProgressRing({ pct, size = 120, stroke = 10, label }: { pct: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fill-none stroke-muted" />
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} className="fill-none stroke-primary transition-all duration-700" />
      </svg>
      <div className="absolute text-center">
        <p className="font-display text-3xl font-semibold leading-none">{pct}%</p>
        {label && <p className="mt-1 text-[11px] text-muted-foreground">{label}</p>}
      </div>
    </div>
  );
}

export function Bar({ pct, className }: { pct: number; className?: string }) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

const pill = "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium";

export function StatusPill({ status }: { status: TaskStatus }) {
  const map: Record<TaskStatus, string> = {
    "Not Started": "bg-muted text-muted-foreground",
    "In Progress": "bg-gold-soft text-foreground",
    Blocked: "bg-destructive-soft text-destructive",
    Completed: "bg-success-soft text-success",
  };
  return <span className={cn(pill, map[status])}>{status}</span>;
}

export function PriorityPill({ priority }: { priority: Priority }) {
  const map: Record<Priority, string> = {
    High: "bg-rose-soft text-destructive",
    Medium: "bg-gold-soft text-foreground",
    Low: "bg-muted text-muted-foreground",
  };
  return <span className={cn(pill, map[priority])}>{priority}</span>;
}

export function BookingPill({ status }: { status: BookingStatus }) {
  const map: Record<BookingStatus, string> = {
    Researching: "bg-muted text-muted-foreground",
    Contacted: "bg-primary-soft text-primary",
    Negotiating: "bg-warning-soft text-warning",
    Confirmed: "bg-success-soft text-success",
    Cancelled: "bg-destructive-soft text-destructive",
  };
  return <span className={cn(pill, map[status])}>{status}</span>;
}

export function RiskPill({ risk }: { risk: "On Track" | "Needs Attention" | "At Risk" }) {
  const map = { "On Track": "bg-success-soft text-success", "Needs Attention": "bg-warning-soft text-warning", "At Risk": "bg-destructive-soft text-destructive" };
  return <span className={cn(pill, map[risk])}>{risk}</span>;
}

export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="card-surface flex flex-col items-center px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary"><Icon className="size-5" /></span>
      <h3 className="mt-4 text-xl font-semibold">{title}</h3>
      {body && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Section({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("card-surface p-4 md:p-5", className)}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Loader({ label = "Loading your wedding…" }: { label?: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <span className="size-8 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
        <p className="text-sm">{label}</p>
      </div>
    </div>
  );
}
