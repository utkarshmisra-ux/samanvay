import { useRef, useState } from "react";
import { ChevronLeft, FileText, Link2, Mail, Pencil, Phone, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { useStore, useWeddingData } from "@/lib/store";
import { effectiveStatus, vendorTotals } from "@/lib/logic";
import { fmt, inr, today, uid } from "@/lib/dates";
import { BOOKING_STATUSES, type Payment, type Vendor } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BookingPill, EmptyState, Section, StatusPill } from "./ui";
import { VendorForm } from "./Vendors";
import { sheetDialog } from "./TaskForm";
import { useGo, useOpenTask, useWorkspace } from "./workspace";

export function VendorDetail({ vendorId }: { vendorId: string }) {
  const { weddingId } = useWorkspace();
  const { wedding, vendors, tasks } = useWeddingData(weddingId);
  const v = vendors.find((x) => x.id === vendorId);
  const go = useGo();
  const openTask = useOpenTask();
  const [edit, setEdit] = useState<Vendor | null>(null);
  const [pay, setPay] = useState<Payment | null>(null);
  const [del, setDel] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [notes, setNotes] = useState<string | null>(null);
  const cloud = useStore((s) => s.supabaseSession);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  if (!wedding) return null;
  if (!v) return <EmptyState icon={FileText} title="Vendor not found" body="It may have been deleted." action={<Button onClick={() => go("vendors")}>Back to vendors</Button>} />;

  const t = vendorTotals(v);
  const update = async (p: Partial<Vendor>, msg?: string) => {
    if (saving) return false;
    setSaving(true);
    try {
      await useStore.getState().upsertVendor({ ...v, ...p });
      if (msg) toast.success(msg);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save vendor");
      return false;
    } finally { setSaving(false); }
  };
  const related = tasks.filter((x) => x.vendorId === v.id);
  
const toggleLink = async (taskId: string, on: boolean) => {
  const task = tasks.find((x) => x.id === taskId);
  if (!task) {
    toast.error("Task not found.");
    return;
  }

  try {
    await useStore.getState().upsertTask({
      ...task,
      vendorId: on ? v.id : undefined,
    });

    toast.success(
      on ? "Vendor linked to task" : "Vendor removed from task"
    );
  } catch (error: unknown) {
    console.error("Failed to update vendor assignment:", error);
    toast.error("Unable to update vendor assignment.");
  }
};


  return (
    <div className="space-y-6 fade-up">
      <Button variant="ghost" size="sm" onClick={() => go("vendors")} className="-ml-2"><ChevronLeft className="size-4" />Vendors</Button>
      <div className="card-surface p-5 md:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-gold">{v.category}{v.ceremony ? ` · ${v.ceremony}` : ""}</p>
            <h1 className="text-3xl font-semibold md:text-4xl">{v.name}</h1>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span>{v.contact}</span>
              <a className="inline-flex items-center gap-1 hover:text-foreground" href={`tel:${v.phone}`}><Phone className="size-3.5" />{v.phone}</a>
              {v.email && <a className="inline-flex items-center gap-1 hover:text-foreground" href={`mailto:${v.email}`}><Mail className="size-3.5" />{v.email}</a>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select disabled={saving} value={v.status} onValueChange={(s) => void update({ status: s as Vendor["status"] }, `Booking status: ${s}`)}>
              <SelectTrigger className="w-40" aria-label="Booking status"><SelectValue /></SelectTrigger>
              <SelectContent>{BOOKING_STATUSES.map((s) => <SelectItem key={s} value={s}><BookingPill status={s} /></SelectItem>)}</SelectContent>
            </Select>
            <Button variant="outline" size="icon" onClick={() => setEdit(v)} aria-label="Edit vendor"><Pencil className="size-4" /></Button>
            <Button variant="outline" size="icon" onClick={() => setDel(true)} aria-label="Delete vendor"><Trash2 className="size-4" /></Button>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 border-t pt-5 sm:grid-cols-4">
          {[["Quoted", v.quoted], ["Agreed", t.agreed], ["Paid", t.paid], ["Remaining", t.remaining]].map(([k, n]) => (
            <div key={k as string}><p className="text-xs text-muted-foreground">{k}</p><p className="font-display text-2xl font-semibold">{inr(n as number)}</p></div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Payments are manual records for your reference — no money moves through Samanvay.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Payments" action={<Button size="sm" variant="outline" onClick={() => setPay({ id: cloud ? crypto.randomUUID() : uid("p"), description: "", amount: 0, dueDate: today(), status: "Pending" })}><Plus className="size-3.5" />Add</Button>}>
          {v.payments.length === 0 ? <p className="text-sm text-muted-foreground">No payment records yet.</p> : (
            <ul className="divide-y text-sm">
              {v.payments.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <button className="min-w-0 flex-1 text-left" onClick={() => setPay(p)}>
                    <p className="font-medium">{p.description}</p>
                    <p className="text-xs text-muted-foreground">{p.status === "Paid" ? `Paid ${fmt(p.paidDate ?? p.dueDate)}` : `Due ${fmt(p.dueDate)}`}</p>
                  </button>
                  <span className="font-medium">{inr(p.amount)}</span>
                  <span className={p.status === "Paid" ? "rounded-full bg-success-soft px-2 text-[11px] text-success" : "rounded-full bg-warning-soft px-2 text-[11px] text-warning"}>{p.status}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Linked tasks" action={<Button size="sm" variant="outline" onClick={() => setLinkOpen(true)}><Link2 className="size-3.5" />Link</Button>}>
          {related.length === 0 ? <p className="text-sm text-muted-foreground">No tasks linked yet.</p> : (
            <ul className="divide-y text-sm">
              {related.map((x) => <li key={x.id} className="flex items-center gap-2 py-2.5"><button className="flex-1 text-left font-medium hover:underline" onClick={() => openTask(x.id)}>{x.title}</button><StatusPill status={effectiveStatus(x, tasks)} /></li>)}
            </ul>
          )}
        </Section>

        <Section title="Notes" action={notes === null ? <Button size="sm" variant="ghost" onClick={() => setNotes(v.notes)}>Edit</Button> : undefined}>
          {notes === null ? <p className="whitespace-pre-wrap text-sm text-muted-foreground">{v.notes || "No notes yet."}</p> : (
            <div className="space-y-2">
              <Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Vendor notes" />
              <div className="flex gap-2"><Button size="sm" disabled={saving} onClick={async () => { if (await update({ notes }, "Notes saved")) setNotes(null); }}>Save</Button><Button size="sm" variant="ghost" onClick={() => setNotes(null)}>Cancel</Button></div>
            </div>
          )}
        </Section>

        <Section title="Documents" action={<Button size="sm" variant="outline" disabled={!!cloud} onClick={() => fileRef.current?.click()}><Upload className="size-3.5" />Attach</Button>}>
          <input ref={fileRef} type="file" className="hidden" onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            update({ documents: [...v.documents, { id: uid("d"), name: file.name, size: file.size, type: file.type || "file", addedAt: today() }] }, "Document attached (demo — stored as metadata only)");
            e.target.value = "";
          }} />
          {v.documents.length === 0 ? <p className="text-sm text-muted-foreground">{cloud ? "Document attachments are not available yet." : "Attach contracts or quotes. In this demo only the file name and details are saved."}</p> : (
            <ul className="space-y-2 text-sm">
              {v.documents.map((d) => (
                <li key={d.id} className="flex items-center gap-3 rounded-lg border p-2.5">
                  <FileText className="size-4 text-primary" />
                  <div className="min-w-0 flex-1"><p className="truncate font-medium">{d.name}</p><p className="text-xs text-muted-foreground">{(d.size / 1024).toFixed(0)} KB · added {fmt(d.addedAt)}</p></div>
                  <Button size="icon" variant="ghost" aria-label="Remove document" onClick={() => update({ documents: v.documents.filter((x) => x.id !== d.id) }, "Document removed")}><Trash2 className="size-4" /></Button>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <VendorForm vendor={edit} wedding={wedding} onClose={() => setEdit(null)} />
      <PaymentDialog p={pay} onClose={() => setPay(null)} onSave={async (p) => {
        await useStore.getState().upsertVendorPayment(v.id, p);
        toast.success("Payment record saved");
      }} onDelete={async (id) => {
        if (v.payments.some(p => p.id === id)) await useStore.getState().removeVendorPayment(v.id, id);
        toast.success("Payment removed");
      }} />

      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent className={sheetDialog}>
          <DialogHeader><DialogTitle className="font-display text-2xl">Link tasks</DialogTitle></DialogHeader>
          <div className="max-h-[60vh] space-y-1 overflow-y-auto">
            {tasks.map((x) => (
              <label key={x.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                <Checkbox checked={x.vendorId === v.id} onCheckedChange={(c) => toggleLink(x.id, !!c)} />{x.title}
              </label>
            ))}
          </div>
          <DialogFooter><Button onClick={() => setLinkOpen(false)}>Done</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={del} onOpenChange={setDel}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete {v.name}?</AlertDialogTitle><AlertDialogDescription>Payment records and documents for this vendor will be removed. Linked tasks stay.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={saving} onClick={async (e) => {
            e.preventDefault();
            setSaving(true);
            try { await useStore.getState().deleteVendor(v.id); toast.success("Vendor deleted"); setDel(false); go("vendors"); }
            catch (error) { toast.error(error instanceof Error ? error.message : "Unable to delete vendor"); }
            finally { setSaving(false); }
          }}>Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function PaymentDialog({ p, onClose, onSave, onDelete }: { p: Payment | null; onClose: () => void; onSave: (p: Payment) => Promise<void>; onDelete: (id: string) => Promise<void> }) {
  const [f, setF] = useState<Payment | null>(p);
  const [saving, setSaving] = useState(false);
  const commit = async (remove = false) => {
    if (!f || saving) return;
    if (!remove && (!f.description.trim() || !f.amount || !f.dueDate)) return toast.error("Add a description, amount and due date");
    setSaving(true);
    try { if (remove) await onDelete(f.id); else await onSave(f); onClose(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Unable to save payment record"); }
    finally { setSaving(false); }
  };
  if (p && f?.id !== p.id) setF(p);
  return (
    <Dialog open={!!p} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={sheetDialog}>
        <DialogHeader><DialogTitle className="font-display text-2xl">Payment record</DialogTitle></DialogHeader>
        {f && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Label htmlFor="p-d">Description</Label><Input id="p-d" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="e.g. Advance, Balance" /></div>
            <div><Label htmlFor="p-a">Amount (₹)</Label><Input id="p-a" type="number" min={0} value={f.amount || ""} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} /></div>
            <div><Label htmlFor="p-due">Due date</Label><Input id="p-due" type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></div>
            <div><Label>Status</Label><Select value={f.status} onValueChange={(s) => setF({ ...f, status: s as Payment["status"], paidDate: s === "Paid" ? f.paidDate ?? today() : undefined })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Pending">Pending</SelectItem><SelectItem value="Paid">Paid</SelectItem></SelectContent></Select></div>
            {f.status === "Paid" && <div><Label htmlFor="p-pd">Payment date</Label><Input id="p-pd" type="date" value={f.paidDate ?? ""} onChange={(e) => setF({ ...f, paidDate: e.target.value })} /></div>}
          </div>
        )}
        <DialogFooter className="gap-2">
          {f && <Button disabled={saving} variant="ghost" className="mr-auto text-destructive" onClick={() => void commit(true)}>Delete</Button>}
          <Button disabled={saving} variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={saving} onClick={() => void commit()}>{saving ? "Saving…" : "Save"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
