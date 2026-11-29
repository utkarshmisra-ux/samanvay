import { signOutFromSupabase } from "@/lib/auth";
import { CLOUD_PORTFOLIO_ENABLED } from "@/lib/releaseScope";
import { saveVendorBusiness, vendorError } from "@/lib/vendorService";
import {
  uploadVendorImage,
  removeVendorImage,
  saveVendorImageCaption,
} from "@/lib/vendorMediaService";
import { CloudVendorCalendarEditor } from "./CloudVendorCalendarEditor";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileText,
  ImagePlus,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  Send,
  Store,
  Trash2,
  UserRound,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import {
  addMonths,
  endOfMonth,
  format,
  getDay,
  startOfMonth,
  eachDayOfInterval,
  parseISO,
} from "date-fns";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";
import { busyDates, quoteMoney } from "@/lib/market";
import { fmt, inr, iso, today, uid } from "@/lib/dates";
import { MARKET_CATEGORIES, type Quote, type VendorProfile } from "@/lib/types";
import { EmptyState, Logo, PageHeader, Section, StatCard, Loader } from "./ui";
import { Confirm, QuotePill, ScoreBreakdown, VerifyPill } from "./market-ui";
import { fileToDataUrl, imgSrc } from "./portfolioImages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function useMyProfile() {
  return useStore((s) =>
    s.supabaseSession
      ? (s.cloudVendor ?? undefined)
      : s.session?.email
        ? s.vendorProfiles.find((p) => p.ownerEmail === s.session!.email)
        : undefined,
  );
}
function useMyQuotes() {
  const p = useMyProfile();
  const all = useStore((s) => s.quotes);
  return all
    .filter((q) => q.profileId === p?.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

const NAV = [
  { to: "/vendor", label: "Overview", icon: LayoutDashboard },
  { to: "/vendor/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/vendor/quotes", label: "Quotations", icon: FileText },
  { to: "/vendor/payments", label: "Payments", icon: Wallet },
  { to: "/vendor/profile", label: "Profile", icon: UserRound },
] as const;

export function VendorShell({ children }: { children: ReactNode }) {
  const profile = useMyProfile();
  const cloud = useStore((s) => s.supabaseSession);
  const session = useStore((s) => s.supabaseSession ?? s.session);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const needsProfile = !profile && pathname !== "/vendor/profile";
  useEffect(() => {
    if (needsProfile) navigate({ to: "/vendor/profile", replace: true });
  }, [needsProfile, navigate]);
  const active = (to: string) =>
    to === "/vendor" ? pathname === "/vendor" || pathname === "/vendor/" : pathname.startsWith(to);
  const logout = async () => {
    try {
      if (cloud) {
        await signOutFromSupabase();
        useStore.getState().setSupabaseSession(null);
      } else useStore.getState().logout();
      toast.success("Signed out");
      navigate({ to: "/" });
    } catch (e) {
      toast.error(vendorError(e));
    }
  };
  const reset = () => {
    useStore.getState().resetDemo();
    toast.success("Demo data reset");
    navigate({ to: "/vendor" });
  };
  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r bg-sidebar p-3 md:flex">
        <Link to="/" className="mb-6 px-2 pt-2" aria-label="Samanvay home">
          <Logo />
        </Link>
        <nav className="flex flex-col gap-1">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium",
                active(n.to)
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60",
              )}
            >
              <n.icon className="size-4" />
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-1">
          {profile && (
            <div className="mb-2 rounded-xl bg-primary p-4 text-primary-foreground">
              <p className="text-xs opacity-80">Vendor studio</p>
              <p className="font-display text-lg font-semibold">{profile.businessName}</p>
              <p className="text-xs opacity-80">
                {profile.category} · {profile.city}
              </p>
            </div>
          )}
          {!cloud && (
            <button
              onClick={reset}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-sidebar-accent/60"
            >
              <RotateCcw className="size-3.5" />
              Reset demo data
            </button>
          )}
          <button
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-sidebar-accent/60"
          >
            <LogOut className="size-3.5" />
            Sign out {session?.name?.split(" ")[0]}
          </button>
        </div>
      </aside>
      <div className="md:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-background/85 px-4 backdrop-blur md:hidden">
          <Link to="/">
            <Logo className="[&>span:last-child]:text-2xl" />
          </Link>
          <Button variant="ghost" size="icon" onClick={logout} aria-label="Sign out">
            <LogOut className="size-5" />
          </Button>
        </header>
        <main className="mx-auto w-full max-w-[1200px] px-4 pb-28 pt-6 md:px-8 md:pb-12">
          {needsProfile ? <Loader label="Setting up your profile…" /> : children}
        </main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card md:hidden">
        {NAV.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            className={cn(
              "flex flex-col items-center gap-0.5 py-2.5 text-[11px]",
              active(n.to) ? "text-primary" : "text-muted-foreground",
            )}
          >
            <n.icon className="size-5" />
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/* ---------------- Overview ---------------- */
export function VendorOverview() {
  const p = useMyProfile();
  const quotes = useMyQuotes();
  if (!p) return null;
  if (p.cloud)
    return (
      <div>
        <PageHeader
          title={`Namaste, ${p.contactName.split(" ")[0]}`}
          subtitle={`${p.businessName} · vendor studio`}
        />
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Portfolio images" value={p.portfolio.length} icon={ImagePlus} />
          <StatCard
            label="Upcoming calendar entries"
            value={(p.calendarEntries ?? []).filter((e) => e.date >= today()).length}
            icon={CalendarDays}
          />
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          Manage your business profile, portfolio and calendar. Quotations, bookings and payments
          will be available in a later step.
        </p>
      </div>
    );
  const t0 = today();
  const booked = quotes.filter((q) => q.status === "Accepted");
  const upcoming = [
    ...booked
      .filter((q) => q.eventDate >= t0)
      .map((q) => ({ id: q.id, date: q.eventDate, title: `${q.coupleNames} · ${q.ceremony}` })),
    ...p.events.filter((e) => e.date >= t0),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const pending = quotes.filter((q) => q.status === "Pending");
  const outstanding = booked.reduce((s, q) => s + quoteMoney(q).pending, 0);
  return (
    <div>
      <PageHeader
        title={`Namaste, ${p.contactName.split(" ")[0]}`}
        subtitle={`${p.businessName} · vendor studio (demo)`}
        actions={
          <Button asChild>
            <Link to="/vendor/quotes">Open quotations</Link>
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Upcoming bookings" value={upcoming.length} icon={CalendarDays} />
        <StatCard
          label="Pending requests"
          value={pending.length}
          icon={FileText}
          tone={pending.length ? "warning" : "success"}
        />
        <StatCard label="Quotes accepted" value={booked.length} icon={Send} tone="success" />
        <StatCard
          label="Outstanding"
          value={inr(outstanding)}
          icon={IndianRupee}
          tone={outstanding ? "critical" : "success"}
        />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Section
          title="Upcoming bookings"
          action={
            <Button variant="link" size="sm" asChild>
              <Link to="/vendor/calendar">Calendar</Link>
            </Button>
          }
        >
          {upcoming.length ? (
            <ul className="divide-y text-sm">
              {upcoming.slice(0, 6).map((u) => (
                <li key={u.id} className="flex justify-between py-2">
                  <span>{u.title}</span>
                  <span className="text-muted-foreground">{fmt(u.date)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No upcoming bookings yet.</p>
          )}
        </Section>
        <Section
          title="New quotation requests"
          action={
            <Button variant="link" size="sm" asChild>
              <Link to="/vendor/quotes">View all</Link>
            </Button>
          }
        >
          {pending.length ? (
            <ul className="divide-y text-sm">
              {pending.map((q) => (
                <li key={q.id} className="py-2">
                  <p className="font-medium">
                    {q.coupleNames} · {q.ceremony}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {fmt(q.eventDate)} · from {q.requesterName} ({q.requesterRole})
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">You're all caught up.</p>
          )}
        </Section>
      </div>
    </div>
  );
}

/* ---------------- Calendar ---------------- */
export function VendorCalendar() {
  const p = useMyProfile();
  const quotes = useStore((s) => s.quotes);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [sel, setSel] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  if (!p) return null;
  const busy = busyDates(p, quotes);
  const bookings = quotes.filter((q) => q.profileId === p.id && q.status === "Accepted");
  const days = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });
  const pad = (getDay(days[0]) + 6) % 7;
  const info = (d: string) => {
    const b = bookings.find((q) => q.eventDate === d);
    if (b) return { kind: "booked" as const, label: `${b.coupleNames} · ${b.ceremony}` };
    if (p.calendarEntries?.some((e) => e.type === "booking" && e.date === d))
      return { kind: "booked" as const, label: "Booked" };
    if (p.blockedDates.includes(d)) return { kind: "blocked" as const, label: "Blocked" };
    const e = p.events.find((x) => x.date === d);
    if (e) return { kind: "event" as const, label: e.title };
    if (p.blockedDates.includes(d)) return { kind: "blocked" as const, label: "Blocked" };
    return { kind: "free" as const, label: "Available" };
  };
  const save = (patch: Partial<VendorProfile>, msg: string) => {
    useStore.getState().upsertProfile({ ...p, ...patch });
    toast.success(msg);
    setSel(null);
    setTitle("");
  };
  const si = sel ? info(sel) : null;
  return (
    <div>
      <PageHeader
        title="Calendar & availability"
        subtitle="Block unavailable dates or add informational events. Informational events do not affect availability."
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <section className="card-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMonth(addMonths(month, -1))}
              aria-label="Previous month"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <h2 className="text-2xl font-semibold">{format(month, "MMMM yyyy")}</h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMonth(addMonths(month, 1))}
              aria-label="Next month"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted-foreground">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: pad }).map((_, i) => (
              <span key={`p${i}`} />
            ))}
            {days.map((dd) => {
              const d = iso(dd);
              const k = info(d).kind;
              return (
                <button
                  key={d}
                  onClick={() => setSel(d)}
                  title={info(d).label}
                  className={cn(
                    "h-11 rounded-lg border text-sm sm:h-14 transition-colors",
                    k === "booked" && "border-primary bg-primary text-primary-foreground",
                    k === "event" && "border-gold bg-gold-soft",
                    k === "blocked" && "bg-muted text-muted-foreground line-through",
                    k === "free" && "hover:bg-primary-soft",
                    d === today() && "ring-2 ring-ring",
                    d === sel && "outline outline-2 outline-primary",
                  )}
                >
                  {format(dd, "d")}
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            <span className="flex items-center gap-1">
              <span className="size-3 rounded bg-primary" />
              Booked via Samanvay
            </span>
            <span className="flex items-center gap-1">
              <span className="size-3 rounded border border-gold bg-gold-soft" />
              Informational event
            </span>
            <span className="flex items-center gap-1">
              <span className="size-3 rounded bg-muted" />
              Blocked
            </span>
            <span className="flex items-center gap-1">
              <span className="size-3 rounded border" />
              Available
            </span>
          </div>
        </section>
        <Section title={sel ? fmt(sel, "EEE, d MMM") : "Select a date"}>
          {p.cloud && sel ? (
            <CloudVendorCalendarEditor key={sel} profile={p} date={sel} />
          ) : !sel || !si ? (
            <p className="text-sm text-muted-foreground">Choose a date on the calendar.</p>
          ) : (
            <div className="space-y-3 text-sm">
              <p>{si.label}</p>
              {si.kind === "free" && (
                <>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => save({ blockedDates: [...p.blockedDates, sel] }, "Date blocked")}
                  >
                    Block this date
                  </Button>
                  <div>
                    <Label htmlFor="evt">Or add a informational event</Label>
                    <Input
                      id="evt"
                      className="mt-1"
                      placeholder="e.g. Sharma wedding, 300 guests"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>
                  <Button
                    className="w-full"
                    disabled={title.trim().length < 3}
                    onClick={() =>
                      save(
                        {
                          events: [...p.events, { id: uid("ev"), date: sel, title: title.trim() }],
                        },
                        "Event added",
                      )
                    }
                  >
                    Add event
                  </Button>
                </>
              )}
              {si.kind === "blocked" && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() =>
                    save({ blockedDates: p.blockedDates.filter((d) => d !== sel) }, "Date reopened")
                  }
                >
                  Make available again
                </Button>
              )}
              {si.kind === "event" && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() =>
                    save({ events: p.events.filter((e) => e.date !== sel) }, "Event removed")
                  }
                >
                  <Trash2 className="size-4" />
                  Remove event
                </Button>
              )}
              {si.kind === "booked" && (
                <p className="text-xs text-muted-foreground">
                  Booked through an accepted quote. Manage it under Quotations.
                </p>
              )}
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}

/* ---------------- Quotations ---------------- */
export function VendorQuotes() {
  const quotes = useMyQuotes();
  const [tab, setTab] = useState("all");
  const [edit, setEdit] = useState<Quote | null>(null);
  const cloud = useStore((s) => s.supabaseSession);
  const list = tab === "all" ? quotes : quotes.filter((q) => q.status === tab);
  if (cloud)
    return (
      <PageHeader
        title="Quotations"
        subtitle="Cloud quotations and bookings are planned for Step 120."
      />
    );
  return (
    <div>
      <PageHeader
        title="Quotations"
        subtitle="Requests from couples and planners. Send a price and they can accept it from their workspace."
      />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          {["all", "Pending", "Sent", "Accepted", "Rejected"].map((t) => (
            <TabsTrigger key={t} value={t}>
              {t === "all" ? "All" : t === "Pending" ? "New" : t} (
              {t === "all" ? quotes.length : quotes.filter((q) => q.status === t).length})
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {list.length === 0 && (
          <div className="lg:col-span-2">
            <EmptyState
              icon={FileText}
              title="Nothing here"
              body="New quotation requests will appear here."
            />
          </div>
        )}
        {list.map((q) => (
          <Section
            key={q.id}
            title={`${q.coupleNames} · ${q.ceremony}`}
            action={<QuotePill status={q.status} />}
          >
            <p className="text-xs text-muted-foreground">
              {fmt(q.eventDate)} · {q.requesterName} (
              {q.requesterRole === "planner" ? "Wedding Planner" : "Couple"}) · requested{" "}
              {fmt(q.createdAt)}
            </p>
            <p className="mt-2 text-sm">“{q.message}”</p>
            {q.price != null && (
              <div className="mt-3 rounded-lg bg-primary-soft p-3 text-sm">
                <p className="font-medium">{inr(q.price)}</p>
                <p className="text-xs text-muted-foreground">{q.service}</p>
              </div>
            )}
            {q.status === "Pending" && (
              <Button className="mt-3" size="sm" onClick={() => setEdit(q)}>
                <Send className="size-4" />
                Create quote
              </Button>
            )}
            {q.status === "Sent" && (
              <Button className="mt-3" size="sm" variant="outline" onClick={() => setEdit(q)}>
                Revise quote
              </Button>
            )}
          </Section>
        ))}
      </div>
      <QuoteDialog q={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function QuoteDialog({ q, onClose }: { q: Quote | null; onClose: () => void }) {
  const [f, setF] = useState({ service: "", price: "" });
  const [err, setErr] = useState<Record<string, string>>({});
  useEffect(() => {
    if (q) {
      setF({ service: q.service ?? "", price: q.price ? String(q.price) : "" });
      setErr({});
    }
  }, [q]);
  const send = () => {
    const e: Record<string, string> = {};
    if (f.service.trim().length < 5) e.service = "Describe what's included";
    if (!(Number(f.price) > 0)) e.price = "Enter a price above zero";
    setErr(e);
    if (Object.keys(e).length || !q) return;
    useStore
      .getState()
      .upsertQuote({ ...q, service: f.service.trim(), price: Number(f.price), status: "Sent" });
    toast.success(`Quote sent to ${q.requesterName}`);
    onClose();
  };
  return (
    <Dialog open={!!q} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Send quotation</DialogTitle>
          <DialogDescription>
            {q?.coupleNames} · {q?.ceremony} · {q && fmt(q.eventDate)}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="sv">Service description</Label>
            <Textarea
              id="sv"
              rows={3}
              className="mt-1"
              value={f.service}
              onChange={(e) => setF({ ...f, service: e.target.value })}
              placeholder="Menu, guest count, staff, setup…"
            />
            {err.service && <p className="mt-1 text-xs text-destructive">{err.service}</p>}
          </div>
          <div>
            <Label htmlFor="pr">Total price (₹)</Label>
            <Input
              id="pr"
              inputMode="numeric"
              className="mt-1"
              value={f.price}
              onChange={(e) => setF({ ...f, price: e.target.value.replace(/\D/g, "") })}
            />
            {err.price && <p className="mt-1 text-xs text-destructive">{err.price}</p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={send}>
            <Send className="size-4" />
            Send quote
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Payments ---------------- */
export function VendorPayments() {
  const booked = useMyQuotes().filter((q) => q.status === "Accepted");
  const [add, setAdd] = useState<Quote | null>(null);
  const [f, setF] = useState({ description: "", amount: "", dueDate: "" });
  const cloud = useStore((s) => s.supabaseSession);
  const tot = booked.reduce(
    (s, q) => {
      const m = quoteMoney(q);
      return { a: s.a + m.agreed, r: s.r + m.received, p: s.p + m.pending };
    },
    { a: 0, r: 0, p: 0 },
  );
  const save = (q: Quote, payments: Quote["payments"], msg: string) => {
    useStore.getState().upsertQuote({ ...q, payments });
    toast.success(msg);
  };
  const addPayment = () => {
    if (!add || !f.description.trim() || !(Number(f.amount) > 0) || !f.dueDate)
      return toast.error("Fill in description, amount and due date");
    save(
      add,
      [
        ...add.payments,
        {
          id: uid("p"),
          description: f.description.trim(),
          amount: Number(f.amount),
          dueDate: f.dueDate,
          status: "Pending",
        },
      ],
      "Payment added to schedule",
    );
    setAdd(null);
    setF({ description: "", amount: "", dueDate: "" });
  };
  return (
    <div>
      {cloud ? (
        <PageHeader title="Payments" subtitle="Cloud payments are planned for Step 120." />
      ) : (
        <>
          <PageHeader
            title="Payment tracking"
            subtitle="Record payments you receive. Clients see the same schedule. No real money moves in this demo."
          />
          <div className="grid grid-cols-3 gap-3">
            <StatCard label="Agreed" value={inr(tot.a)} icon={IndianRupee} />
            <StatCard label="Received" value={inr(tot.r)} icon={Wallet} tone="success" />
            <StatCard
              label="Pending"
              value={inr(tot.p)}
              icon={FileText}
              tone={tot.p ? "warning" : "success"}
            />
          </div>
          <div className="mt-6 space-y-4">
            {booked.length === 0 && (
              <EmptyState
                icon={Wallet}
                title="No bookings yet"
                body="When a client accepts your quote, its payment schedule shows up here."
              />
            )}
            {booked.map((q) => {
              const m = quoteMoney(q);
              return (
                <Section
                  key={q.id}
                  title={`${q.coupleNames} · ${q.ceremony}`}
                  action={
                    <Button size="sm" variant="outline" onClick={() => setAdd(q)}>
                      Add instalment
                    </Button>
                  }
                >
                  <p className="text-xs text-muted-foreground">
                    {fmt(q.eventDate)} · agreed {inr(m.agreed)} · received {inr(m.received)} ·
                    balance {inr(m.pending)}
                  </p>
                  {q.payments.length === 0 ? (
                    <p className="mt-3 text-sm text-muted-foreground">
                      No instalments yet — add one.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y text-sm">
                      {q.payments.map((x) => (
                        <li
                          key={x.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                        >
                          <span>
                            {x.description}
                            <span className="block text-xs text-muted-foreground">
                              {x.status === "Paid"
                                ? `Received ${fmt(x.paidDate ?? x.dueDate)}`
                                : `Due ${fmt(x.dueDate)}${x.dueDate < today() ? " · overdue" : ""}`}
                            </span>
                          </span>
                          <span className="flex items-center gap-3">
                            <b>{inr(x.amount)}</b>
                            {x.status === "Paid" ? (
                              <span className="rounded-full bg-success-soft px-2 py-0.5 text-[11px] text-success">
                                Received
                              </span>
                            ) : (
                              <Confirm
                                title="Mark as received?"
                                body={`${inr(x.amount)} from ${q.requesterName}. The client will see this as paid.`}
                                action="Mark received"
                                onConfirm={() =>
                                  save(
                                    q,
                                    q.payments.map((y) =>
                                      y.id === x.id
                                        ? { ...y, status: "Paid", paidDate: today() }
                                        : y,
                                    ),
                                    "Payment marked as received",
                                  )
                                }
                              >
                                {(open) => (
                                  <Button size="sm" onClick={open}>
                                    Mark received
                                  </Button>
                                )}
                              </Confirm>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>
              );
            })}
          </div>
          <Dialog open={!!add} onOpenChange={(o) => !o && setAdd(null)}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="font-display text-2xl">Add instalment</DialogTitle>
                <DialogDescription>{add?.coupleNames}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label htmlFor="pd">Description</Label>
                  <Input
                    id="pd"
                    className="mt-1"
                    value={f.description}
                    onChange={(e) => setF({ ...f, description: e.target.value })}
                    placeholder="Advance (30%)"
                  />
                </div>
                <div>
                  <Label htmlFor="pa">Amount (₹)</Label>
                  <Input
                    id="pa"
                    className="mt-1"
                    inputMode="numeric"
                    value={f.amount}
                    onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })}
                  />
                </div>
                <div>
                  <Label htmlFor="pdd">Due date</Label>
                  <Input
                    id="pdd"
                    type="date"
                    className="mt-1"
                    value={f.dueDate}
                    onChange={(e) => setF({ ...f, dueDate: e.target.value })}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setAdd(null)}>
                  Cancel
                </Button>
                <Button onClick={addPayment}>Add</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}

/* ---------------- Profile ---------------- */
export function VendorProfileEditor() {
  const existing = useMyProfile();
  const cloud = useStore((s) => s.supabaseSession);
  const session = useStore((s) => s.supabaseSession ?? s.session);
  const navigate = useNavigate();
  const blank: VendorProfile = {
    id: uid("vp"),
    ownerEmail: session?.email,
    businessName: "",
    category: "Catering",
    city: "",
    contactName: session?.name ?? "",
    phone: "",
    email: session?.email ?? "",
    years: 0,
    weddingsDone: 0,
    description: "",
    startingPrice: 0,
    portfolio: [],
    reviewCount: 0,
    verified: false,
    blockedDates: [],
    events: [],
  };
  const [f, setF] = useState<VendorProfile>(existing ?? blank);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const up = (p: Partial<VendorProfile>) => setF({ ...f, ...p });
  const save = async () => {
    if (busy) return;
    const e: Record<string, string> = {};
    if (!f.businessName.trim()) e.businessName = "Required";
    if (!f.city.trim()) e.city = "Required";
    if (!f.contactName.trim()) e.contactName = "Required";
    if (!/^[+\d][\d\s-]{7,}$/.test(f.phone.trim())) e.phone = "Enter a valid phone number";
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email";
    if (f.description.trim().length < 20) e.description = "At least 20 characters";
    if (!(f.startingPrice > 0)) e.startingPrice = "Enter a starting price";
    setErr(e);
    if (Object.keys(e).length) return toast.error("Please fix the highlighted fields");
    setBusy(true);
    let detailsSaved = false;
    try {
      if (cloud) {
        const saved = await saveVendorBusiness(cloud.id, f, existing?.id);
        const latest = useStore.getState().cloudVendor;
        const merged = {
          ...saved,
          portfolio: latest?.portfolio ?? [],
          calendarEntries: latest?.calendarEntries ?? [],
          blockedDates: latest?.blockedDates ?? [],
          events: latest?.events ?? [],
        };
        useStore.getState().setCloudVendor(merged, cloud);
        detailsSaved = true;
        for (let i = 0; CLOUD_PORTFOLIO_ENABLED && i < f.portfolio.length; i++) {
          if (useStore.getState().supabaseSession !== cloud)
            throw new Error("Account changed during save");
          await saveVendorImageCaption(cloud.id, saved.id, f.portfolio[i], i);
        }
        const current = useStore.getState().cloudVendor!;
        const complete = { ...current, portfolio: CLOUD_PORTFOLIO_ENABLED ? f.portfolio : current.portfolio };
        useStore.getState().setCloudVendor(complete, cloud);
        setF(complete);
      } else useStore.getState().upsertProfile(f);
      toast.success(
        existing ? "Profile saved" : "Profile created — you're live in Discover Vendors",
      );
      if (!existing) navigate({ to: "/vendor" });
    } catch (error) {
      toast.error(
        (detailsSaved ? "Business details saved; some captions may not be saved. " : "") +
          vendorError(error),
      );
    } finally {
      setBusy(false);
    }
  };
  const upload = async (files: FileList | null) => {
    if (!files?.length || busy) return;
    if (cloud && !CLOUD_PORTFOLIO_ENABLED) return toast.error("Portfolio uploads are deferred for V0.1");
    if (cloud && !existing)
      return toast.error("Save your business details before uploading images");
    setBusy(true);
    try {
      if (cloud && existing) {
        for (const file of [...files].slice(0, 8)) {
          if (useStore.getState().supabaseSession !== cloud)
            throw new Error("Account changed during upload");
          const image = await uploadVendorImage(
            cloud.id,
            existing.id,
            file,
            useStore.getState().cloudVendor?.portfolio.length ?? 0,
          );
          const latest = useStore.getState().cloudVendor!;
          useStore
            .getState()
            .setCloudVendor({ ...latest, portfolio: [...latest.portfolio, image] }, cloud);
          setF((draft) => ({ ...draft, portfolio: [...draft.portfolio, image] }));
        }
        toast.success("Images published");
        return;
      }
      const imgs = await Promise.all(
        [...files]
          .filter((x) => x.type.startsWith("image/"))
          .slice(0, 8)
          .map(async (file) => ({
            id: uid("img"),
            url: await fileToDataUrl(file),
            caption: file.name.replace(/\.[^.]+$/, ""),
          })),
      );
      up({ portfolio: [...f.portfolio, ...imgs] });
      toast.success(`${imgs.length} image(s) added — save to publish`);
    } catch (error) {
      toast.error(vendorError(error));
    } finally {
      setBusy(false);
    }
  };
  const removeImage = async (id: string) => {
    if (busy) return;
    if (cloud && !CLOUD_PORTFOLIO_ENABLED) return toast.error("Portfolio uploads are deferred for V0.1");
    if (!cloud || !existing) {
      up({ portfolio: f.portfolio.filter((x) => x.id !== id) });
      return;
    }
    setBusy(true);
    try {
      const cleaned = await removeVendorImage(cloud.id, existing.id, id);
      const latest = useStore.getState().cloudVendor!;
      useStore
        .getState()
        .setCloudVendor(
          { ...latest, portfolio: latest.portfolio.filter((im) => im.id !== id) },
          cloud,
        );
      setF((draft) => ({ ...draft, portfolio: draft.portfolio.filter((im) => im.id !== id) }));
      if (cleaned) toast.success("Image removed");
      else toast.warning("Image unpublished; Storage cleanup could not be confirmed.");
    } catch (error) {
      toast.error(vendorError(error));
    } finally {
      setBusy(false);
    }
  };
  const field = (k: keyof VendorProfile, label: string, node: ReactNode) => (
    <div>
      <Label>{label}</Label>
      <div className="mt-1">{node}</div>
      {err[k] && <p className="mt-1 text-xs text-destructive">{err[k]}</p>}
    </div>
  );
  return (
    <div>
      <PageHeader
        title={existing ? "Business profile" : "Create your vendor profile"}
        subtitle={
          cloud
            ? "Publish business information in Discover Vendors. Contact details remain private."
            : "This is what couples and planners see in Discover Vendors."
        }
        actions={
          <Button disabled={busy} onClick={() => void save()}>
            {existing ? "Save changes" : "Create profile"}
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Section title="Business details">
            <div className="grid gap-3 sm:grid-cols-2">
              {field(
                "businessName",
                "Business name",
                <Input
                  value={f.businessName}
                  onChange={(e) => up({ businessName: e.target.value })}
                />,
              )}
              {field(
                "category",
                "Category",
                <Select
                  value={f.category}
                  onValueChange={(v) => up({ category: v as VendorProfile["category"] })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MARKET_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>,
              )}
              {field(
                "city",
                "City",
                <Input
                  value={f.city}
                  onChange={(e) => up({ city: e.target.value })}
                  placeholder="Delhi NCR"
                />,
              )}
              {field(
                "contactName",
                "Contact person",
                <Input
                  value={f.contactName}
                  onChange={(e) => up({ contactName: e.target.value })}
                />,
              )}
              {field(
                "phone",
                "Phone",
                <Input
                  value={f.phone}
                  onChange={(e) => up({ phone: e.target.value })}
                  placeholder="+91 98xxx xxxxx"
                />,
              )}
              {field(
                "email",
                "Email",
                <Input value={f.email} onChange={(e) => up({ email: e.target.value })} />,
              )}
              {field(
                "years",
                "Years of experience",
                <Input
                  inputMode="numeric"
                  value={f.years || ""}
                  onChange={(e) => up({ years: Number(e.target.value.replace(/\D/g, "")) })}
                />,
              )}
              {field(
                "weddingsDone",
                "Weddings completed",
                <Input
                  inputMode="numeric"
                  value={f.weddingsDone || ""}
                  onChange={(e) => up({ weddingsDone: Number(e.target.value.replace(/\D/g, "")) })}
                />,
              )}
              {field(
                "startingPrice",
                "Starting price (₹)",
                <Input
                  inputMode="numeric"
                  value={f.startingPrice || ""}
                  onChange={(e) => up({ startingPrice: Number(e.target.value.replace(/\D/g, "")) })}
                />,
              )}
            </div>
            <div className="mt-3">
              {field(
                "description",
                "Service description",
                <Textarea
                  rows={4}
                  value={f.description}
                  onChange={(e) => up({ description: e.target.value })}
                  placeholder="What you offer, capacity, specialities…"
                />,
              )}
            </div>
          </Section>
          <Section
            title="Portfolio & proof of work"
            action={
              <Button size="sm" variant="outline" asChild disabled={busy || (!!cloud && !CLOUD_PORTFOLIO_ENABLED)}>
                <label className="cursor-pointer">
                  <ImagePlus className="size-4" />
                  {busy ? "Adding…" : "Upload images"}
                  <input
                    type="file"
                    disabled={busy || (!!cloud && (!existing || !CLOUD_PORTFOLIO_ENABLED))}
                    accept={cloud ? "image/jpeg,image/png,image/webp" : "image/*"}
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      void upload(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
              </Button>
            }
          >
            {cloud && (
              <p className="mb-3 text-xs text-muted-foreground">
                {!CLOUD_PORTFOLIO_ENABLED
                  ? "Portfolio uploads are deferred for V0.1. Business details and calendar remain available."
                  : existing
                  ? "JPEG, PNG or WebP · 5 MiB maximum per image. Uploads and removals publish immediately; save captions with Save changes."
                  : "Save your business details first to enable portfolio uploads."}
              </p>
            )}
            {f.portfolio.length === 0 ? (
              <EmptyState
                icon={Store}
                title="No images yet"
                body={cloud && !CLOUD_PORTFOLIO_ENABLED ? "You can add portfolio photos in a later release." : "Upload photos of past weddings. Six or more images gives you full portfolio credit."}
              />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {f.portfolio.map((im) => (
                  <figure key={im.id} className="group relative">
                    <img
                      src={imgSrc(im.url)}
                      alt={im.caption}
                      className="aspect-[4/3] w-full rounded-lg object-cover"
                    />
                    <Input
                      className="mt-1 h-8 text-xs"
                      disabled={busy || (!!cloud && !CLOUD_PORTFOLIO_ENABLED)}
                      value={im.caption}
                      onChange={(e) =>
                        up({
                          portfolio: f.portfolio.map((x) =>
                            x.id === im.id ? { ...x, caption: e.target.value } : x,
                          ),
                        })
                      }
                      aria-label="Caption"
                    />
                    <button
                      disabled={busy || (!!cloud && !CLOUD_PORTFOLIO_ENABLED)}
                      onClick={() => void removeImage(im.id)}
                      className="absolute right-1.5 top-1.5 rounded-full bg-card/90 p-1.5 text-destructive"
                      aria-label="Remove image"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </figure>
                ))}
              </div>
            )}
            <p className="mt-3 text-[11px] text-muted-foreground">
              Uploaded images are shown as provided by you; they are not marked verified.
            </p>
          </Section>
        </div>
        <div className="space-y-4">
          <ScoreBreakdown p={f} />
          <div className="card-surface p-4 text-sm">
            <p className="mb-2 font-medium">Verification</p>
            <VerifyPill p={f} />
            <p className="mt-2 text-xs text-muted-foreground">
              In the full product, verification would follow a document check. It can't be
              self-assigned here.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
