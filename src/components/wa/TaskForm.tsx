import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { Milestone, Task, Vendor, Wedding } from "@/lib/types";
import { PRIORITIES, STATUSES } from "@/lib/types";
import { wouldCreateCycle } from "@/lib/logic";
import { today, uid } from "@/lib/dates";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

export const sheetDialog = "max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-[100dvh] max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-h-[100dvh] overflow-y-auto sm:max-w-xl";

const NONE = "__none";

export function TaskForm({
  open, onOpenChange, task, wedding, milestones, tasks, vendors, defaultMilestone,
}: {
  open: boolean; onOpenChange: (o: boolean) => void; task?: Task | null; wedding: Wedding;
  milestones: Milestone[]; tasks: Task[]; vendors: Vendor[]; defaultMilestone?: string;
}) {
  const [saving, setSaving] = useState(false);
  const blank = (): Task => ({
    id: crypto.randomUUID(), weddingId: wedding.id, milestoneId: defaultMilestone ?? milestones[0]?.id ?? "", title: "", description: "",
    owner: "", dueDate: today(), priority: "Medium", status: "Not Started", dependsOn: [],
  });
  const [form, setForm] = useState<Task>(task ?? blank());
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => { if (open) { setForm(task ?? blank()); setErrors({}); } }, [open, task?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof Task>(k: K, v: Task[K]) => setForm((f) => ({ ...f, [k]: v }));
  const toggleDep = (id: string) => {
    const next = form.dependsOn.includes(id) ? form.dependsOn.filter((d) => d !== id) : [...form.dependsOn, id];
    if (wouldCreateCycle(form.id, next, tasks)) {
      toast.error("That would create a circular dependency.");
      return;
    }
    set("dependsOn", next);
  };


const save = async () => {
  if (saving) return;
  const e: Record<string, string> = {};

  if (!form.title.trim()) e.title = "Task name is required";
  if (!form.dueDate) e.dueDate = "Pick a due date";
  if (!form.milestoneId) e.milestoneId = "Choose a milestone";

  setErrors(e);
  if (Object.keys(e).length) return;

  setSaving(true);
  try {
    await useStore.getState().upsertTask({
      ...form,
      title: form.title.trim(),
    });

    toast.success(task ? "Task updated" : "Task created");
    onOpenChange(false);
  } catch (error: unknown) {
    console.error("Failed to save task:", error);
    toast.error(
      error instanceof Error
        ? error.message
        : "Unable to save task. Please try again."
    );
  } finally {
  setSaving(false);
}
};



  const others = tasks.filter((t) => t.id !== form.id);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={sheetDialog}>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{task ? "Edit task" : "New task"}</DialogTitle>
          <DialogDescription>Tasks feed your timeline, progress and smart alerts.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div>
            <Label htmlFor="t-title">Task name</Label>
            <Input id="t-title" value={form.title} onChange={(e) => set("title", e.target.value)} aria-invalid={!!errors.title} />
            {errors.title && <p className="mt-1 text-xs text-destructive">{errors.title}</p>}
          </div>
          <div>
            <Label htmlFor="t-desc">Description</Label>
            <Textarea id="t-desc" rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Milestone</Label>
              <Select value={form.milestoneId} onValueChange={(v) => set("milestoneId", v)}>
                <SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger>
                <SelectContent>{milestones.map((m) => <SelectItem key={m.id} value={m.id}>{m.title}</SelectItem>)}</SelectContent>
              </Select>
              {errors.milestoneId && <p className="mt-1 text-xs text-destructive">{errors.milestoneId}</p>}
            </div>
            <div>
              <Label>Ceremony</Label>
              <Select value={form.ceremony ?? NONE} onValueChange={(v) => set("ceremony", v === NONE ? undefined : v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>General</SelectItem>
                  {wedding.ceremonies.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="t-owner">Owner</Label>
              <Input id="t-owner" placeholder="e.g. Couple, Mom, Planner" value={form.owner} onChange={(e) => set("owner", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="t-due">Due date</Label>
              <Input id="t-due" type="date" value={form.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
              {errors.dueDate && <p className="mt-1 text-xs text-destructive">{errors.dueDate}</p>}
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={form.priority} onValueChange={(v) => set("priority", v as Task["priority"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v as Task["status"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label>Related vendor</Label>
              <Select value={form.vendorId ?? NONE} onValueChange={(v) => set("vendorId", v === NONE ? undefined : v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>None</SelectItem>
                  {vendors.map((v) => <SelectItem key={v.id} value={v.id}>{v.name} · {v.category}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Depends on</Label>
            <p className="mb-2 text-xs text-muted-foreground">This task shows as blocked until these are completed.</p>
            <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border p-2">
              {others.length === 0 && <p className="p-2 text-sm text-muted-foreground">No other tasks yet.</p>}
              {others.map((t) => (
                <label key={t.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                  <Checkbox checked={form.dependsOn.includes(t.id)} onCheckedChange={() => toggleDep(t.id)} />
                  <span className="truncate">{t.title}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{task ? "Save changes" : "Create task"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
