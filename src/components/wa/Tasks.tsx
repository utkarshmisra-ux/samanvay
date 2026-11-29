import { useEffect, useMemo, useState } from "react";
import { Link2, ListChecks, Pencil, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useStore, useWeddingData } from "@/lib/store";
import { blockers, dependents, effectiveStatus } from "@/lib/logic";
import { daysUntil, fmt, fmtShort } from "@/lib/dates";
import { PRIORITIES, STATUSES, type Task } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { EmptyState, PageHeader, PriorityPill, StatusPill } from "./ui";
import { TaskForm } from "./TaskForm";
import { useAskAI, useIntent, useWorkspace } from "./workspace";

const ALL = "all";
const pr = { High: 0, Medium: 1, Low: 2 };

export function Tasks() {
  const { weddingId } = useWorkspace();
  const { wedding, tasks, milestones, vendors } = useWeddingData(weddingId);
  const ask = useAskAI();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(ALL);
  const [priority, setPriority] = useState(ALL);
  const [ceremony, setCeremony] = useState(ALL);
  const [due, setDue] = useState(ALL);
  const [sort, setSort] = useState<"deadline" | "priority">("deadline");
  const [form, setForm] = useState<{ open: boolean; task: Task | null }>({ open: false, task: null });
  const [detailId, setDetailId] = useState<string | null>(null);
  const [delId, setDelId] = useState<string | null>(null);
  const focus = useIntent((s) => s.focusTask);

  useEffect(() => {
    if (focus) { setDetailId(focus); useIntent.getState().set({ focusTask: null }); }
  }, [focus]);

  const list = useMemo(() => {
    return tasks
      .filter((t) => !q || `${t.title} ${t.description} ${t.owner}`.toLowerCase().includes(q.toLowerCase()))
      .filter((t) => status === ALL || effectiveStatus(t, tasks) === status)
      .filter((t) => priority === ALL || t.priority === priority)
      .filter((t) => ceremony === ALL || (t.ceremony ?? "General") === ceremony)
      .filter((t) => {
        if (due === ALL) return true;
        const d = daysUntil(t.dueDate);
        if (due === "overdue") return d < 0 && t.status !== "Completed";
        if (due === "week") return d >= 0 && d <= 7;
        return d >= 0 && d <= 30;
      })
      .sort((a, b) => (sort === "deadline" ? a.dueDate.localeCompare(b.dueDate) : pr[a.priority] - pr[b.priority] || a.dueDate.localeCompare(b.dueDate)));
  }, [tasks, q, status, priority, ceremony, due, sort]);

  if (!wedding) return null;
  const detail = tasks.find((t) => t.id === detailId) ?? null;
 
const complete = async (t: Task, done: boolean) => {
  if (done && effectiveStatus(t, tasks) === "Blocked") {
    toast.error("Finish its prerequisite tasks first.");
    return;
  }

  const unblocked = done
    ? dependents(t.id, tasks).filter(
        (d) => blockers(d, tasks).length === 1
      )
    : [];

  try {
    await useStore.getState().upsertTask({
      ...t,
      status: done ? "Completed" : "In Progress",
    });

    toast.success(
      done
        ? `Completed "${t.title}"${
            unblocked.length
              ? ` · unblocked ${unblocked.length} task(s)`
              : ""
          }`
        : "Task reopened"
    );
  } catch (error: unknown) {
    console.error("Failed to update task:", error);
    toast.error("Unable to update task. Please try again.");
  }
};


  return (
    <div className="fade-up">
      <PageHeader title="Tasks" subtitle={`${tasks.filter((t) => t.status === "Completed").length} of ${tasks.length} completed`} actions={<Button onClick={() => setForm({ open: true, task: null })}><Plus className="size-4" />New task</Button>} />

      <div className="card-surface mb-4 grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search tasks" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search tasks" />
        </div>
        <Filter value={status} onChange={setStatus} label="Status" options={STATUSES} />
        <Filter value={priority} onChange={setPriority} label="Priority" options={PRIORITIES} />
        <Filter value={ceremony} onChange={setCeremony} label="Ceremony" options={["General", ...wedding.ceremonies.map((c) => c.name)]} />
        <div className="flex gap-2">
          <Select value={due} onValueChange={setDue}>
            <SelectTrigger aria-label="Due date"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value={ALL}>Any date</SelectItem><SelectItem value="overdue">Overdue</SelectItem><SelectItem value="week">Next 7 days</SelectItem><SelectItem value="month">Next 30 days</SelectItem></SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => setSort(v as "deadline")}>
            <SelectTrigger aria-label="Sort"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="deadline">By deadline</SelectItem><SelectItem value="priority">By priority</SelectItem></SelectContent>
          </Select>
        </div>
      </div>

      {tasks.length === 0 ? (
        <EmptyState icon={ListChecks} title="No tasks yet" body="Create a new task to start planning." action={<Button onClick={() => setForm({ open: true, task: null })}>Create a new task</Button>} />
      ) : list.length === 0 ? (
        <EmptyState icon={Search} title="No tasks match" body="Try clearing some filters." />
      ) : (
        <>
          {/* Desktop table */}
          <div className="card-surface hidden overflow-hidden lg:block">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr><th className="w-10 p-3" /><th className="p-3">Task</th><th className="p-3">Ceremony</th><th className="p-3">Owner</th><th className="p-3">Due</th><th className="p-3">Priority</th><th className="p-3">Status</th><th className="p-3" /></tr>
              </thead>
              <tbody className="divide-y">
                {list.map((t) => <Row key={t.id} t={t} tasks={tasks} onOpen={() => setDetailId(t.id)} onToggle={(d) => complete(t, d)} onEdit={() => setForm({ open: true, task: t })} onDelete={() => setDelId(t.id)} />)}
              </tbody>
            </table>
          </div>
          {/* Mobile / tablet cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
            {list.map((t) => {
              const st = effectiveStatus(t, tasks);
              const d = daysUntil(t.dueDate);
              return (
                <div key={t.id} className="card-surface p-4">
                  <div className="flex items-start gap-3">
                    <Checkbox className="mt-1" checked={t.status === "Completed"} onCheckedChange={(c) => complete(t, !!c)} aria-label={`Complete ${t.title}`} />
                    <button className="min-w-0 flex-1 text-left" onClick={() => setDetailId(t.id)}>
                      <p className={cn("font-medium", t.status === "Completed" && "text-muted-foreground line-through")}>{t.title}</p>
                      <p className="text-xs text-muted-foreground">{t.owner || "Unassigned"} · {t.ceremony ?? "General"}</p>
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <StatusPill status={st} /><PriorityPill priority={t.priority} />
                    <span className={cn("ml-auto text-xs", d < 0 && t.status !== "Completed" ? "text-destructive" : "text-muted-foreground")}>{fmtShort(t.dueDate)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <Sheet open={!!detail} onOpenChange={(o) => !o && setDetailId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {detail && (
            <>
              <SheetHeader>
                <SheetTitle className="font-display text-2xl">{detail.title}</SheetTitle>
                <SheetDescription>{detail.description || "No description."}</SheetDescription>
              </SheetHeader>
              <div className="space-y-4 px-4 pb-6 text-sm">
                <div className="flex flex-wrap gap-2"><StatusPill status={effectiveStatus(detail, tasks)} /><PriorityPill priority={detail.priority} /></div>
                <dl className="grid grid-cols-2 gap-3">
                  <Info k="Due" v={fmt(detail.dueDate)} /><Info k="Owner" v={detail.owner || "—"} />
                  <Info k="Ceremony" v={detail.ceremony ?? "General"} /><Info k="Milestone" v={milestones.find((m) => m.id === detail.milestoneId)?.title ?? "—"} />
                  <Info k="Vendor" v={vendors.find((v) => v.id === detail.vendorId)?.name ?? "—"} />
                </dl>
                <div>
                  <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">Depends on</p>
                  {detail.dependsOn.length === 0 ? <p className="text-muted-foreground">No prerequisites.</p> : detail.dependsOn.map((id) => {
                    const dt = tasks.find((x) => x.id === id);
                    return dt && <button key={id} onClick={() => setDetailId(id)} className="flex w-full items-center gap-2 rounded-md py-1 text-left hover:underline"><Link2 className="size-3.5" />{dt.title}<span className="ml-auto"><StatusPill status={effectiveStatus(dt, tasks)} /></span></button>;
                  })}
                </div>
                <div>
                  <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">Required for</p>
                  {dependents(detail.id, tasks).length === 0 ? <p className="text-muted-foreground">Nothing depends on this.</p> : dependents(detail.id, tasks).map((dt) => (
                    <button key={dt.id} onClick={() => setDetailId(dt.id)} className="flex w-full items-center gap-2 py-1 text-left hover:underline"><Link2 className="size-3.5" />{dt.title}</button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button onClick={() => complete(detail, detail.status !== "Completed")} disabled={detail.status !== "Completed" && effectiveStatus(detail, tasks) === "Blocked"}>{detail.status === "Completed" ? "Reopen" : "Mark complete"}</Button>
                  <Button variant="outline" onClick={() => setForm({ open: true, task: detail })}><Pencil className="size-4" />Edit</Button>
                  <Button variant="ghost" onClick={() => ask(`What is blocking ${detail.title}?`)}><Sparkles className="size-4" />Ask AI</Button>
                  <Button variant="ghost" className="text-destructive" onClick={() => setDelId(detail.id)}><Trash2 className="size-4" />Delete</Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={!!delId} onOpenChange={(o) => !o && setDelId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this task?</AlertDialogTitle>
            <AlertDialogDescription>"{tasks.find((t) => t.id === delId)?.title}" will be removed, along with any dependency links to it.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            
<AlertDialogAction
  onClick={(event) => {
    event.preventDefault();

    if (!delId) return;

    void (async () => {
      try {
        await useStore.getState().deleteTask(delId);

        setDetailId(null);
        setDelId(null);
        toast.success("Task deleted");
      } catch (error: unknown) {
        console.error("Failed to delete task:", error);
        toast.error("Unable to delete task. Please try again.");
      }
    })();
  }}
>
  Delete
</AlertDialogAction>

          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <TaskForm open={form.open} onOpenChange={(o) => setForm((s) => ({ ...s, open: o }))} task={form.task} wedding={wedding} milestones={milestones} tasks={tasks} vendors={vendors} />
    </div>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return <div><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-medium">{v}</dd></div>;
}

function Filter({ value, onChange, label, options }: { value: string; onChange: (v: string) => void; label: string; options: readonly string[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent><SelectItem value={ALL}>All {label.toLowerCase()}</SelectItem>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
    </Select>
  );
}

function Row({ t, tasks, onOpen, onToggle, onEdit, onDelete }: { t: Task; tasks: Task[]; onOpen: () => void; onToggle: (d: boolean) => void; onEdit: () => void; onDelete: () => void }) {
  const st = effectiveStatus(t, tasks);
  const d = daysUntil(t.dueDate);
  const b = blockers(t, tasks);
  return (
    <tr className="hover:bg-muted/40">
      <td className="p-3"><Checkbox checked={t.status === "Completed"} onCheckedChange={(c) => onToggle(!!c)} aria-label={`Complete ${t.title}`} /></td>
      <td className="p-3">
        <button className="text-left" onClick={onOpen}>
          <p className={cn("font-medium", t.status === "Completed" && "text-muted-foreground line-through")}>{t.title}</p>
          {b.length > 0 && <p className="flex items-center gap-1 text-xs text-destructive"><Link2 className="size-3" />Waits on {b.map((x) => x.title).join(", ")}</p>}
        </button>
      </td>
      <td className="p-3 text-muted-foreground">{t.ceremony ?? "General"}</td>
      <td className="p-3 text-muted-foreground">{t.owner || "—"}</td>
      <td className={cn("whitespace-nowrap p-3", d < 0 && t.status !== "Completed" ? "font-medium text-destructive" : "text-muted-foreground")}>{fmtShort(t.dueDate)}</td>
      <td className="p-3"><PriorityPill priority={t.priority} /></td>
      <td className="p-3"><StatusPill status={st} /></td>
      <td className="p-3">
        <div className="flex justify-end gap-1">
          <Button size="icon" variant="ghost" onClick={onEdit} aria-label="Edit"><Pencil className="size-4" /></Button>
          <Button size="icon" variant="ghost" onClick={onDelete} aria-label="Delete"><Trash2 className="size-4" /></Button>
        </div>
      </td>
    </tr>
  );
}
