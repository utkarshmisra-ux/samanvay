import { useEffect, useState } from "react";
import { Plus, Search, Store } from "lucide-react";
import { toast } from "sonner";
import { useStore, useWeddingData } from "@/lib/store";
import { vendorTotals } from "@/lib/logic";
import { inr, uid } from "@/lib/dates";
import { BOOKING_STATUSES, VENDOR_CATEGORIES, type Vendor, type Wedding } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BookingPill, EmptyState, PageHeader, StatCard } from "./ui";
import { sheetDialog } from "./TaskForm";
import { useGo, useWorkspace } from "./workspace";
import { CheckCircle2, Clock, Wallet } from "lucide-react";

const ALL = "all";
const NONE = "__none";

export function Vendors() {
  const { weddingId } = useWorkspace();
  const { wedding, vendors } = useWeddingData(weddingId);
  const go = useGo();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState(ALL);
  const [st, setSt] = useState(ALL);
  const [form, setForm] = useState<Vendor | null>(null);
  if (!wedding) return null;

  const list = vendors
    .filter((v) => !q || `${v.name} ${v.contact}`.toLowerCase().includes(q.toLowerCase()))
    .filter((v) => cat === ALL || v.category === cat)
    .filter((v) => st === ALL || v.status === st);
  const totals = vendors.reduce((a, v) => { const t = vendorTotals(v); return { agreed: a.agreed + t.agreed, paid: a.paid + t.paid }; }, { agreed: 0, paid: 0 });

  return (
    <div className="fade-up">
      <PageHeader title="Vendors" subtitle="Bookings, contacts and manually tracked payments." actions={<Button onClick={() => setForm(blankVendor(wedding))}><Plus className="size-4" />Add vendor</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Vendors" value={vendors.length} icon={Store} />
        <StatCard label="Confirmed" value={vendors.filter((v) => v.status === "Confirmed").length} icon={CheckCircle2} tone="success" />
        <StatCard label="Agreed total" value={<span className="text-2xl md:text-3xl">{inr(totals.agreed)}</span>} icon={Wallet} />
        <StatCard label="Balance due" value={<span className="text-2xl md:text-3xl">{inr(totals.agreed - totals.paid)}</span>} icon={Clock} tone="warning" />
      </div>
      <div className="card-surface mb-4 grid gap-2 p-3 sm:grid-cols-3">
        <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" placeholder="Search vendors" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search vendors" /></div>
        <Select value={cat} onValueChange={setCat}><SelectTrigger aria-label="Category"><SelectValue /></SelectTrigger><SelectContent><SelectItem value={ALL}>All categories</SelectItem>{VENDOR_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
        <Select value={st} onValueChange={setSt}><SelectTrigger aria-label="Booking status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value={ALL}>All statuses</SelectItem>{BOOKING_STATUSES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
      </div>
      {vendors.length === 0 ? (
        <EmptyState icon={Store} title="No vendors yet" body="Track venues, caterers, photographers and more." action={<Button onClick={() => setForm(blankVendor(wedding))}>Add your first vendor</Button>} />
      ) : list.length === 0 ? <EmptyState icon={Search} title="No vendors match" /> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((v) => {
            const t = vendorTotals(v);
            return (
              <button key={v.id} onClick={() => go("vendor", v.id)} className="card-surface p-4 text-left transition-shadow hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><p className="text-xs uppercase tracking-wider text-gold">{v.category}</p><p className="truncate font-display text-xl font-semibold">{v.name}</p></div>
                  <BookingPill status={v.status} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{v.contact} · {v.phone}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 border-t pt-3 text-xs">
                  <div><p className="text-muted-foreground">{v.agreed ? "Agreed" : "Quoted"}</p><p className="font-medium">{inr(v.agreed || v.quoted)}</p></div>
                  <div><p className="text-muted-foreground">Paid</p><p className="font-medium">{inr(t.paid)}</p></div>
                  <div><p className="text-muted-foreground">Balance</p><p className="font-medium">{inr(t.remaining)}</p></div>
                </div>
              </button>
            );
          })}
        </div>
      )}
      <VendorForm vendor={form} wedding={wedding} onClose={() => setForm(null)} onSaved={(v, isNew) => isNew && go("vendor", v.id)} />
    </div>
  );
}

export const blankVendor = (w: Wedding): Vendor => ({
  id: useStore.getState().supabaseSession ? crypto.randomUUID() : uid("v"), weddingId: w.id, name: "", category: "Venue", contact: "", phone: "", email: "", status: "Researching",
  quoted: 0, agreed: 0, notes: "", payments: [], documents: [],
});

export function VendorForm({ vendor, wedding, onClose, onSaved }: { vendor: Vendor | null; wedding: Wedding; onClose: () => void; onSaved?: (v: Vendor, isNew: boolean) => void }) {
  const [f, setF] = useState<Vendor | null>(vendor);
  const [err, setErr] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => { setF(vendor); setErr({}); }, [vendor]);
  const isNew = !!vendor && !useStore.getState().vendors.some((v) => v.id === vendor.id);
  const set = <K extends keyof Vendor>(k: K, v: Vendor[K]) => setF((x) => (x ? { ...x, [k]: v } : x));
  const save = async () => {
    if (!f || saving) return;
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Vendor name is required";
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email";
    setErr(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      await useStore.getState().upsertVendor(f);
      toast.success(isNew ? "Vendor added" : "Vendor updated");
      onSaved?.(f, isNew);
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save vendor");
    } finally { setSaving(false); }
  };
  return (
    <Dialog open={!!vendor} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={sheetDialog}>
        <DialogHeader><DialogTitle className="font-display text-2xl">{isNew ? "Add vendor" : "Edit vendor"}</DialogTitle></DialogHeader>
        {f && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Label htmlFor="v-n">Vendor name</Label><Input id="v-n" value={f.name} onChange={(e) => set("name", e.target.value)} />{err.name && <p className="mt-1 text-xs text-destructive">{err.name}</p>}</div>
            <div><Label>Category</Label><Select value={f.category} onValueChange={(v) => set("category", v as Vendor["category"])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{VENDOR_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>Booking status</Label><Select value={f.status} onValueChange={(v) => set("status", v as Vendor["status"])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{BOOKING_STATUSES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
            <div><Label htmlFor="v-c">Contact person</Label><Input id="v-c" value={f.contact} onChange={(e) => set("contact", e.target.value)} /></div>
            <div><Label htmlFor="v-p">Phone</Label><Input id="v-p" value={f.phone} onChange={(e) => set("phone", e.target.value)} /></div>
            <div className="sm:col-span-2"><Label htmlFor="v-e">Email</Label><Input id="v-e" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} />{err.email && <p className="mt-1 text-xs text-destructive">{err.email}</p>}</div>
            <div><Label htmlFor="v-q">Quoted (₹)</Label><Input id="v-q" type="number" min={0} value={f.quoted || ""} onChange={(e) => set("quoted", Number(e.target.value))} /></div>
            <div><Label htmlFor="v-a">Agreed (₹)</Label><Input id="v-a" type="number" min={0} value={f.agreed || ""} onChange={(e) => set("agreed", Number(e.target.value))} /></div>
            <div className="sm:col-span-2"><Label>Related ceremony</Label><Select value={f.ceremony ?? NONE} onValueChange={(v) => set("ceremony", v === NONE ? undefined : v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value={NONE}>All / general</SelectItem>{wedding.ceremonies.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="sm:col-span-2"><Label htmlFor="v-x">Notes</Label><Textarea id="v-x" value={f.notes} onChange={(e) => set("notes", e.target.value)} /></div>
          </div>
        )}
        <DialogFooter className="gap-2"><Button variant="outline" disabled={saving} onClick={onClose}>Cancel</Button><Button disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save vendor"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
