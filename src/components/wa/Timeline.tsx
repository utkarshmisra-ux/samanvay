import { useState } from "react";
import { ChevronDown, Link2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { useStore, useWeddingData } from "@/lib/store";
import { blockers, computeAlerts, effectiveStatus, milestoneProgress } from "@/lib/logic";
import { daysUntil, fmt, fmtShort } from "@/lib/dates";
import type { Milestone, Task } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Bar, EmptyState, PageHeader, PriorityPill, StatusPill } from "./ui";
import { TaskForm, sheetDialog } from "./TaskForm";
import { useWorkspace } from "./workspace";

export function Timeline() {
  const { weddingId } = useWorkspace();
  const { wedding, tasks, milestones, vendors } = useWeddingData(weddingId);
  const [openIds, setOpenIds] = useState<string[]>(() => milestones.slice(0, 2).map((m) => m.id));
  const [editM, setEditM] = useState<Milestone | null>(null);
  const [taskForm, setTaskForm] = useState<{ open: boolean; task: Task | null; milestone?: string }>({ open: false, task: null });
  if (!wedding) return null;
  const alertTaskIds = new Set(computeAlerts(tasks, vendors).filter((a) => a.severity === "critical").map((a) => a.taskId));

  const toggle = (id: string) => setOpenIds((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const newMilestone = () => setEditM({ id: crypto.randomUUID(), weddingId: wedding.id, title: "", description: "", targetDate: wedding.date });

  return (
    <div className="fade-up">
      <PageHeader
        title="Timeline"
        subtitle={`From ${fmt(wedding.planningStart)} to ${fmt(wedding.date)} · ${milestones.length} milestones`}
        actions={<><Button variant="outline" onClick={newMilestone}><Plus className="size-4" />Milestone</Button><Button onClick={() => setTaskForm({ open: true, task: null })}><Plus className="size-4" />Task</Button></>}
      />
      {milestones.length === 0 ? <EmptyState icon={Plus} title="No milestones yet" body="Add your first milestone to start building the timeline." action={<Button onClick={newMilestone}>Add milestone</Button>} /> : (
        <ol className="relative ml-3 space-y-5 border-l-2 border-dashed border-rose/60 pl-6 md:ml-6 md:pl-10">
          {milestones.map((m) => {
            const mt = tasks.filter((t) => t.milestoneId === m.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
            const p = milestoneProgress(m, tasks);
            const d = daysUntil(m.targetDate);
            const risk = mt.some((t) => alertTaskIds.has(t.id));
            const passed = d < 0 && p.pct < 100;
            const isOpen = openIds.includes(m.id);
            return (
              <li key={m.id} className="relative">
                <span className={cn("absolute -left-[33px] top-5 grid size-4 place-items-center rounded-full border-2 border-background md:-left-[49px]", p.pct === 100 ? "bg-success" : risk || passed ? "bg-destructive" : "bg-gold")} />
                <div className="card-surface">
                  <button onClick={() => toggle(m.id)} className="flex w-full items-start gap-3 p-4 text-left md:p-5" aria-expanded={isOpen}>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium uppercase tracking-wider text-gold">{fmt(m.targetDate, "MMMM yyyy")} · {d >= 0 ? `in ${d} days` : `${-d} days ago`}</p>
                      <h3 className="text-2xl font-semibold">{m.title}</h3>
                      <p className="text-sm text-muted-foreground">{m.description}</p>
                      <div className="mt-3 flex items-center gap-3">
                        <Bar pct={p.pct} className="max-w-xs" />
                        <span className="whitespace-nowrap text-xs text-muted-foreground">{p.done}/{p.total}</span>
                        {(risk || passed) && <span className="whitespace-nowrap rounded-full bg-destructive-soft px-2 text-[11px] font-medium text-destructive">Needs attention</span>}
                      </div>
                    </div>
                    <ChevronDown className={cn("mt-1 size-5 shrink-0 transition-transform", isOpen && "rotate-180")} />
                  </button>
                  {isOpen && (
                    <div className="border-t px-4 pb-4 md:px-5">
                      <ul className="divide-y">
                        {mt.map((t) => {
                          const b = blockers(t, tasks);
                          return (
                            <li key={t.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:gap-3">
                              <button className="min-w-0 flex-1 text-left" onClick={() => setTaskForm({ open: true, task: t })}>
                                <p className="font-medium">{t.title}</p>
                                <p className="text-xs text-muted-foreground">
                                  {t.owner} · due {fmtShort(t.dueDate)}
                                  {b.length > 0 && <span className="ml-2 inline-flex items-center gap-1 text-destructive"><Link2 className="size-3" />waits on {b.map((x) => x.title).join(", ")}</span>}
                                </p>
                              </button>
                              <div className="flex gap-2"><PriorityPill priority={t.priority} /><StatusPill status={effectiveStatus(t, tasks)} /></div>
                            </li>
                          );
                        })}
                        {mt.length === 0 && <li className="py-3 text-sm text-muted-foreground">No tasks in this milestone.</li>}
                      </ul>
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => setTaskForm({ open: true, task: null, milestone: m.id })}><Plus className="size-3.5" />Add task</Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditM(m)}><Pencil className="size-3.5" />Edit milestone</Button>
                      </div>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <MilestoneDialog m={editM} onClose={() => setEditM(null)} />
      <TaskForm open={taskForm.open} onOpenChange={(o) => setTaskForm((s) => ({ ...s, open: o }))} task={taskForm.task} defaultMilestone={taskForm.milestone} wedding={wedding} milestones={milestones} tasks={tasks} vendors={vendors} />
    </div>
  );
}

function MilestoneDialog({ m, onClose }: { m: Milestone | null; onClose: () => void }) {
  const [f, setF] = useState<Milestone | null>(m);
  const [saving, setSaving] = useState(false);
  if (m && f?.id !== m.id) setF(m);
  return (
    <Dialog open={!!m} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={sheetDialog}>
        <DialogHeader><DialogTitle className="font-display text-2xl">Milestone</DialogTitle></DialogHeader>
        {f && (
          <div className="grid gap-4">
            <div><Label htmlFor="m-t">Title</Label><Input id="m-t" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
            <div><Label htmlFor="m-d">Target date</Label><Input id="m-d" type="date" value={f.targetDate} onChange={(e) => setF({ ...f, targetDate: e.target.value })} /></div>
            <div><Label htmlFor="m-x">Description</Label><Textarea id="m-x" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
          </div>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={saving} onClick={async () => {
            if (saving) return;
            if (!f?.title.trim()) return toast.error("Give the milestone a title");
            setSaving(true);
            try {
              await useStore.getState().upsertMilestone(f);
              toast.success("Milestone saved");
              onClose();
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Unable to save milestone");
            } finally { setSaving(false); }
          }}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
