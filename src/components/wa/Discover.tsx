import { loadVendorBusyDates, vendorError } from "@/lib/vendorService";
import { useVendorCatalog } from "./useVendorCatalog";
import { useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  CalendarCheck,
  CalendarX,
  Compass,
  FileText,
  MapPin,
  Search,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { useStore, useWeddingData } from "@/lib/store";
import { busyDates, isAvailable, quoteMoney, rankScore } from "@/lib/market";
import { fmt, inr, today, uid } from "@/lib/dates";
import { MARKET_CATEGORIES, type Quote, type VendorProfile } from "@/lib/types";
import { useWorkspace } from "./workspace";
import { EmptyState, PageHeader, Section } from "./ui";
import { Confirm, QuotePill, ScoreBadge, ScoreBreakdown, VerifyPill } from "./market-ui";
import { imgSrc } from "./portfolioImages";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function Discover() {
  const { role, weddingId } = useWorkspace();
  const { wedding } = useWeddingData(weddingId);
  const profiles = useStore((s) => s.vendorProfiles);
  const allQuotes = useStore((s) => s.quotes);
  const session = useStore((s) => s.session);
  const [cat, setCat] = useState("all");
  const [city, setCity] = useState("all");
  const [budget, setBudget] = useState("");
  const [date, setDate] = useState("");
  const [view, setView] = useState<VendorProfile | null>(null);
  const [ask, setAsk] = useState<VendorProfile | null>(null);

  const catalog = useVendorCatalog(date);
  const cloud = catalog.cloud;
  const cities = useMemo(() => [...new Set(profiles.map((p) => p.city))].sort(), [profiles]);
  const list = profiles
    .filter((p) => (cat === "all" || p.category === cat) && (city === "all" || p.city === city))
    .filter((p) => !budget || p.startingPrice <= Number(budget))
    .filter((p) => !date || (cloud ? !catalog.busy.has(p.id) : isAvailable(p, allQuotes, date)))
    .sort((a, b) => rankScore(b).score - rankScore(a).score);
  const mine = allQuotes
    .filter((q) => q.weddingId === weddingId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (!wedding) return null;
  const clear = () => {
    setCat("all");
    setCity("all");
    setBudget("");
    setDate("");
  };

  return (
    <div>
      <PageHeader
        title="Discover Vendors"
        subtitle={
          cloud
            ? `Find vendors for ${wedding.coupleNames}. Quotes and bookings are planned for Step 120.`
            : `Find, compare and request quotes for ${wedding.coupleNames}. Demo marketplace.`
        }
        actions={
          cloud ? (
            <Button variant="outline" onClick={catalog.refresh}>
              Refresh vendors
            </Button>
          ) : undefined
        }
      />
      <Tabs defaultValue="browse">
        <TabsList>
          <TabsTrigger value="browse">Browse</TabsTrigger>
          <TabsTrigger disabled={!!cloud} value="quotes">
            Quotes & bookings{mine.length ? ` (${mine.length})` : ""}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="browse" className="mt-4">
          <div className="card-surface mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <Label className="text-xs">Category</Label>
              <Select value={cat} onValueChange={setCat}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {MARKET_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Location</Label>
              <Select value={city} onValueChange={setCity}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All cities</SelectItem>
                  {cities.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="bud" className="text-xs">
                Max starting price (₹)
              </Label>
              <Input
                id="bud"
                className="mt-1"
                inputMode="numeric"
                placeholder="Any"
                value={budget}
                onChange={(e) => setBudget(e.target.value.replace(/\D/g, ""))}
              />
            </div>
            <div>
              <Label htmlFor="avd" className="text-xs">
                Available on
              </Label>
              <Input
                id="avd"
                className="mt-1"
                type="date"
                min={today()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button variant="ghost" className="w-full" onClick={clear}>
                Clear filters
              </Button>
            </div>
          </div>
          {catalog.error ? (
            <div role="alert">
              <p>{catalog.error}</p>
              <Button onClick={catalog.refresh}>Retry</Button>
            </div>
          ) : catalog.loading ? (
            <p role="status">Loading vendors and availability…</p>
          ) : list.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No vendors match"
              body="Try another city, a higher budget or a different date."
              action={
                <Button variant="outline" onClick={clear}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((p) => (
                <article key={p.id} className="card-surface flex flex-col overflow-hidden">
                  <div className="flex h-40 gap-0.5 overflow-hidden bg-muted">
                    {p.portfolio.length ? (
                      p.portfolio
                        .slice(0, 3)
                        .map((im, i) => (
                          <img
                            key={im.id}
                            src={imgSrc(im.url)}
                            alt={im.caption}
                            loading="lazy"
                            className={`h-full min-w-0 object-cover ${i === 0 ? "flex-[2]" : "flex-1"}`}
                          />
                        ))
                    ) : (
                      <div className="grid w-full place-items-center text-xs text-muted-foreground">
                        No portfolio yet
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-xl font-semibold">{p.businessName}</h3>
                        <p className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Briefcase className="size-3" />
                          {p.category}
                          <MapPin className="ml-2 size-3" />
                          {p.city}
                        </p>
                      </div>
                      <ScoreBadge p={p} />
                    </div>
                    <p className="mt-2 text-sm">
                      From <b>{inr(p.startingPrice)}</b>
                      {p.category === "Catering" ? " / plate" : ""}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {p.years} yrs experience · {p.weddingsDone} weddings ·{" "}
                      {p.reviewCount
                        ? `★ ${p.rating} (${p.reviewCount} reviews)`
                        : p.cloud
                          ? "Reviews unavailable"
                          : "No reviews yet"}
                    </p>
                    <div className="mt-2">
                      <VerifyPill p={p} />
                    </div>
                    <div className="mt-auto grid grid-cols-3 gap-2 pt-4">
                      <Button size="sm" variant="outline" onClick={() => setView(p)}>
                        Profile
                      </Button>
                      <Availability p={p} defaultDate={date || wedding.date} />
                      <Button size="sm" disabled={!!cloud} onClick={() => setAsk(p)}>
                        Quote
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="quotes" className="mt-4">
          <MyQuotes quotes={mine} />
        </TabsContent>
      </Tabs>

      <ProfileDialog
        p={view ? (profiles.find((p) => p.id === view.id) ?? null) : null}
        onClose={() => setView(null)}
        onQuote={(p) => {
          setView(null);
          setAsk(p);
        }}
      />
      <RequestDialog
        p={cloud ? null : ask}
        onClose={() => setAsk(null)}
        ceremonies={wedding.ceremonies.map((c) => c.name)}
        defaultDate={date || wedding.date}
        onSend={(d) => {
          if (!ask || cloud) return;
          useStore.getState().upsertQuote({
            id: uid("q"),
            profileId: ask.id,
            weddingId: wedding.id,
            requesterRole: role === "planner" ? "planner" : "couple",
            requesterName: session?.name ?? "Guest",
            coupleNames: wedding.coupleNames,
            eventDate: d.date,
            ceremony: d.ceremony,
            message: d.message,
            status: "Pending",
            createdAt: today(),
            payments: [],
          });
          toast.success(`Quote requested from ${ask.businessName}`);
          setAsk(null);
        }}
      />
    </div>
  );
}

function Availability({ p, defaultDate }: { p: VendorProfile; defaultDate: string }) {
  const quotes = useStore((s) => s.quotes);
  const [d, setD] = useState(defaultDate);
  const session = useStore((s) => s.supabaseSession);
  const [open, setOpen] = useState(false);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{
    session: typeof session;
    date: string;
    retry: number;
    busy?: boolean;
    error?: string;
  }>();
  useEffect(() => {
    setD(defaultDate);
  }, [defaultDate]);
  useEffect(() => {
    if (!session || !open || !d) return;
    let cancelled = false;
    loadVendorBusyDates(session.id, p.id, d)
      .then((dates) => {
        if (!cancelled && useStore.getState().supabaseSession === session)
          setResult({ session, date: d, retry, busy: dates.includes(d) });
      })
      .catch((error) => {
        if (!cancelled && useStore.getState().supabaseSession === session)
          setResult({ session, date: d, retry, error: vendorError(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [session, open, d, p.id, retry]);
  const current = result?.session === session && result?.date === d && result?.retry === retry;
  const busy = busyDates(p, quotes);
  const ok = d && (session ? current && !result?.error && !result?.busy : !busy.has(d));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline">
          Dates
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64">
        <Label htmlFor={`d-${p.id}`} className="text-xs">
          Check a date
        </Label>
        <Input
          id={`d-${p.id}`}
          type="date"
          className="mt-1"
          value={d}
          onChange={(e) => setD(e.target.value)}
        />
        {session && d && !current ? (
          <p role="status">Checking availability…</p>
        ) : session && current && result?.error ? (
          <div role="alert">
            <p>{result.error}</p>
            <Button onClick={() => setRetry((n) => n + 1)}>Retry</Button>
          </div>
        ) : (
          d && (
            <p
              className={`mt-3 flex items-center gap-2 text-sm font-medium ${ok ? "text-success" : "text-destructive"}`}
            >
              {ok ? <CalendarCheck className="size-4" /> : <CalendarX className="size-4" />}
              {ok ? "Available" : "Unavailable"} on {fmt(d)}
            </p>
          )
        )}
        <p className="mt-2 text-[11px] text-muted-foreground">
          Based on the vendor's own calendar.
        </p>
      </PopoverContent>
    </Popover>
  );
}

function ProfileDialog({
  p,
  onClose,
  onQuote,
}: {
  p: VendorProfile | null;
  onClose: () => void;
  onQuote: (p: VendorProfile) => void;
}) {
  return (
    <Dialog open={!!p} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        {p && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-3xl">{p.businessName}</DialogTitle>
              <DialogDescription>
                {p.category} · {p.city} · from {inr(p.startingPrice)}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap gap-2">
              <VerifyPill p={p} />
              {p.reviewCount ? (
                <span className="text-xs">
                  ★ {p.rating} from {p.reviewCount} reviews
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {p.cloud ? "Reviews unavailable" : "No reviews yet"}
                </span>
              )}
            </div>
            <p className="text-sm">{p.description}</p>
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs text-muted-foreground">Experience</dt>
                <dd className="font-medium">{p.years} years</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Weddings</dt>
                <dd className="font-medium">{p.weddingsDone}</dd>
              </div>
              {!p.cloud && (
                <>
                  <div>
                    <dt className="text-xs text-muted-foreground">Contact</dt>
                    <dd className="font-medium">{p.contactName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Phone</dt>
                    <dd className="font-medium">{p.phone}</dd>
                  </div>
                </>
              )}
            </dl>
            {p.portfolio.length > 0 && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {p.portfolio.map((im) => (
                  <figure key={im.id}>
                    <img
                      src={imgSrc(im.url)}
                      alt={im.caption}
                      loading="lazy"
                      className="aspect-[4/3] w-full rounded-lg object-cover"
                    />
                    <figcaption className="mt-1 text-[11px] text-muted-foreground">
                      {im.caption}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
            <ScoreBreakdown p={p} />
            <DialogFooter>
              <Button disabled={p.cloud} onClick={() => onQuote(p)}>
                <Send className="size-4" />
                Request quote
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function RequestDialog({
  p,
  onClose,
  onSend,
  ceremonies,
  defaultDate,
}: {
  p: VendorProfile | null;
  onClose: () => void;
  onSend: (d: { date: string; ceremony: string; message: string }) => void;
  ceremonies: string[];
  defaultDate: string;
}) {
  const quotes = useStore((s) => s.quotes);
  const [f, setF] = useState({
    date: defaultDate,
    ceremony: ceremonies[0] ?? "Wedding",
    message: "",
  });
  const [err, setErr] = useState<Record<string, string>>({});
  const busy = p ? busyDates(p, quotes).has(f.date) : false;
  const submit = () => {
    const e: Record<string, string> = {};
    if (!f.date) e.date = "Pick an event date";
    if (f.message.trim().length < 10)
      e.message = "Tell the vendor a little more (at least 10 characters)";
    setErr(e);
    if (!Object.keys(e).length) onSend(f);
  };
  return (
    <Dialog
      open={!!p}
      onOpenChange={(o) => {
        if (!o) {
          onClose();
          setErr({});
        } else setF({ date: defaultDate, ceremony: ceremonies[0] ?? "Wedding", message: "" });
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Request a quote</DialogTitle>
          <DialogDescription>{p?.businessName}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="qd">Event date</Label>
            <Input
              id="qd"
              type="date"
              className="mt-1"
              value={f.date}
              onChange={(e) => setF({ ...f, date: e.target.value })}
            />
            {err.date && <p className="mt-1 text-xs text-destructive">{err.date}</p>}
            {busy && (
              <p className="mt-1 text-xs text-warning">
                This vendor already shows this date as booked — you can still ask.
              </p>
            )}
          </div>
          <div>
            <Label>Ceremony</Label>
            <Select value={f.ceremony} onValueChange={(v) => setF({ ...f, ceremony: v })}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ceremonies.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="qm">What do you need?</Label>
            <Textarea
              id="qm"
              className="mt-1"
              rows={4}
              placeholder="Guest count, style, special requests…"
              value={f.message}
              onChange={(e) => setF({ ...f, message: e.target.value })}
            />
            {err.message && <p className="mt-1 text-xs text-destructive">{err.message}</p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>
            <Send className="size-4" />
            Send request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MyQuotes({ quotes }: { quotes: Quote[] }) {
  const profiles = useStore((s) => s.vendorProfiles);
  if (!quotes.length)
    return (
      <EmptyState
        icon={FileText}
        title="No quote requests yet"
        body="Browse vendors and tap Quote to ask for pricing."
      />
    );
  const set = (q: Quote, status: Quote["status"]) => {
    useStore.getState().upsertQuote({ ...q, status });
    toast.success(status === "Accepted" ? "Quote accepted — booking confirmed" : "Quote declined");
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {quotes.map((q) => {
        const p = profiles.find((x) => x.id === q.profileId);
        const m = quoteMoney(q);
        return (
          <Section
            key={q.id}
            title={p?.businessName ?? "Vendor"}
            action={<QuotePill status={q.status} />}
          >
            <p className="text-xs text-muted-foreground">
              {q.ceremony} · {fmt(q.eventDate)} · requested {fmt(q.createdAt)}
            </p>
            <p className="mt-2 text-sm">{q.message}</p>
            {q.status === "Pending" && (
              <p className="mt-3 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                Waiting for the vendor to send a quote.
              </p>
            )}
            {q.price != null && q.status !== "Pending" && (
              <div className="mt-3 rounded-lg bg-primary-soft p-3 text-sm">
                <p className="font-medium">{inr(q.price)}</p>
                <p className="text-xs text-muted-foreground">{q.service}</p>
              </div>
            )}
            {q.status === "Sent" && (
              <div className="mt-3 flex gap-2">
                <Confirm
                  title="Accept this quote?"
                  body={`This confirms a booking with ${p?.businessName} for ${inr(q.price ?? 0)}.`}
                  action="Accept & book"
                  onConfirm={() => set(q, "Accepted")}
                >
                  {(open) => (
                    <Button size="sm" onClick={open}>
                      Accept
                    </Button>
                  )}
                </Confirm>
                <Confirm
                  title="Decline this quote?"
                  body="The vendor will see it as rejected."
                  action="Decline"
                  onConfirm={() => set(q, "Rejected")}
                >
                  {(open) => (
                    <Button size="sm" variant="outline" onClick={open}>
                      Decline
                    </Button>
                  )}
                </Confirm>
              </div>
            )}
            {q.status === "Accepted" && (
              <div className="mt-3">
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-muted p-2">
                    <p className="text-muted-foreground">Agreed</p>
                    <p className="font-semibold">{inr(m.agreed)}</p>
                  </div>
                  <div className="rounded-lg bg-success-soft p-2">
                    <p className="text-muted-foreground">Paid</p>
                    <p className="font-semibold">{inr(m.received)}</p>
                  </div>
                  <div className="rounded-lg bg-warning-soft p-2">
                    <p className="text-muted-foreground">Balance</p>
                    <p className="font-semibold">{inr(m.pending)}</p>
                  </div>
                </div>
                {q.payments.length > 0 ? (
                  <ul className="mt-3 divide-y text-sm">
                    {q.payments.map((x) => (
                      <li key={x.id} className="flex items-center justify-between gap-2 py-2">
                        <span>
                          {x.description}
                          <span className="block text-xs text-muted-foreground">
                            {x.status === "Paid"
                              ? `Received ${fmt(x.paidDate ?? x.dueDate)}`
                              : `Due ${fmt(x.dueDate)}`}
                          </span>
                        </span>
                        <span className={x.status === "Paid" ? "text-success" : ""}>
                          {inr(x.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-xs text-muted-foreground">
                    The vendor hasn't set a payment schedule yet.
                  </p>
                )}
              </div>
            )}
          </Section>
        );
      })}
      <p className="text-xs text-muted-foreground lg:col-span-2">
        <Compass className="mr-1 inline size-3" />
        Demo only — no real payments are processed.
      </p>
    </div>
  );
}
