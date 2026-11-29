import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Check, ChevronLeft, ChevronRight, Link2, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { createSupabaseWeddingWithPlan } from "@/lib/weddingService";
import { generatePlan, type GeneratedPlan } from "@/lib/planGenerator";
import { fmt, shift, today, uid } from "@/lib/dates";
import { CEREMONY_OPTIONS, PLANNING_PRIORITIES, PRIORITIES, STYLES, type Wedding, type Priority } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PriorityPill } from "./ui";

const STEPS = ["Basics", "Ceremonies", "Preferences", "Generate", "Review"];
const GEN_STEPS = ["Understanding your wedding preferences", "Identifying important milestones", "Mapping task dependencies", "Building your personalised timeline"];

export function Onboarding({ mode }: { mode: "couple" | "planner" }) {
  const navigate = useNavigate();
  const session = useStore((s) => s.session);
  const [step, setStep] = useState(0);
  const [w, setW] = useState<Wedding>(() => ({
    id: uid("w"), owner: mode, coupleNames: "", date: shift(today(), 180), location: "", guests: 200, budget: 2500000,
    ceremonies: [{ name: "Wedding" }], style: "Traditional", planningStart: today(), priorities: [], notes: "",
    clientName: "", contactEmail: "",
  }));
  const [custom, setCustom] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [gen, setGen] = useState(0);
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedWeddingId, setSavedWeddingId] = useState<string | null>(null);
  const set = <K extends keyof Wedding>(k: K, v: Wedding[K]) => setW((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (step !== 3) return;
    setGen(0);
    const timers = GEN_STEPS.map((_, i) => setTimeout(() => setGen(i + 1), 650 * (i + 1)));
    const done = setTimeout(() => { setPlan(generatePlan(w)); setStep(4); }, 650 * GEN_STEPS.length + 400);
    return () => { timers.forEach(clearTimeout); clearTimeout(done); };
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const validate = () => {
    const e: Record<string, string> = {};
    if (step === 0) {
      if (mode === "planner" && !w.clientName?.trim()) e.clientName = "Client name is required";
      if (mode === "planner" && w.contactEmail && !/^\S+@\S+\.\S+$/.test(w.contactEmail)) e.contactEmail = "Enter a valid email";
      if (!w.coupleNames.trim()) e.coupleNames = "Add the couple's names";
      if (!w.date || w.date <= today()) e.date = "Pick a future wedding date";
      if (!w.location.trim()) e.location = "Add a city or location";
      if (!w.guests || w.guests < 1) e.guests = "Enter an estimate";
    }
    if (step === 1 && !w.ceremonies.length) e.ceremonies = "Pick at least one ceremony";
    if (step === 2 && (!w.planningStart || w.planningStart >= w.date)) e.planningStart = "Planning must start before the wedding";
    setErrors(e);
    return !Object.keys(e).length;
  };
  const next = () => validate() && setStep((s) => s + 1);

  const toggleCeremony = (name: string) =>
    set("ceremonies", w.ceremonies.some((c) => c.name === name) ? w.ceremonies.filter((c) => c.name !== name) : [...w.ceremonies, { name }]);

  const confirm = async () => {
    if (!plan || saving || savedWeddingId) return;

    const store = useStore.getState();

    if (store.supabaseSession) {
      setSaving(true);
      try {
        const weddingId = await createSupabaseWeddingWithPlan(w, plan);
        setSavedWeddingId(weddingId);
        toast.success("Wedding and complete plan saved to Supabase!");
        if (useStore.getState().supabaseSession !== store.supabaseSession) return;
        if (mode === "planner") {
          await navigate({ to: "/planner/$weddingId", params: { weddingId }, replace: true });
        } else {
          await navigate({ to: "/app", replace: true });
        }
      } catch (error) {
        console.error("Wedding creation failed:", error);
        toast.error(
          error instanceof Error ? error.message : "Unable to save wedding"
        );
      } finally {
        setSaving(false);
      }
      return;
    }

    store.addWedding(w, plan.milestones, plan.tasks);
    toast.success(
      mode === "planner"
        ? `${w.coupleNames} added to your portfolio`
        : "Your plan is ready!"
    );

    if (mode === "planner") {
      await navigate({
        to: "/planner/$weddingId",
        params: { weddingId: w.id },
      });
    } else {
      await navigate({ to: "/app" });
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <ol className="mb-8 flex items-center gap-2">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-1 flex-col gap-1.5">
            <span className={cn("h-1 rounded-full", i <= step ? "bg-primary" : "bg-muted")} />
            <span className={cn("hidden text-xs sm:block", i === step ? "font-medium text-foreground" : "text-muted-foreground")}>{i + 1}. {s}</span>
          </li>
        ))}
      </ol>

      <div className="card-surface p-5 md:p-8 fade-up" key={step}>
        {step === 0 && (
          <>
            <h2 className="text-3xl font-semibold">{mode === "planner" ? "New client wedding" : `Welcome${session ? `, ${session.name.split(" ")[0]}` : ""}! Let's start with the basics.`}</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {mode === "planner" && (
                <>
                  <Field id="cl" label="Client name" error={errors.clientName}><Input id="cl" value={w.clientName} onChange={(e) => set("clientName", e.target.value)} /></Field>
                  <Field id="ce" label="Contact email (informational)" error={errors.contactEmail}><Input id="ce" type="email" value={w.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} /></Field>
                </>
              )}
              <Field id="cn" label="Couple names" error={errors.coupleNames} className="sm:col-span-2"><Input id="cn" placeholder="e.g. Aarav & Meera" value={w.coupleNames} onChange={(e) => set("coupleNames", e.target.value)} /></Field>
              <Field id="wd" label="Wedding date" error={errors.date}><Input id="wd" type="date" value={w.date} onChange={(e) => set("date", e.target.value)} /></Field>
              <Field id="lo" label="City / location" error={errors.location}><Input id="lo" placeholder="e.g. Udaipur" value={w.location} onChange={(e) => set("location", e.target.value)} /></Field>
              <Field id="gu" label="Estimated guests" error={errors.guests}><Input id="gu" type="number" min={1} value={w.guests || ""} onChange={(e) => set("guests", Number(e.target.value))} /></Field>
              <Field id="bu" label="Estimated budget (₹)"><Input id="bu" type="number" min={0} step={50000} value={w.budget || ""} onChange={(e) => set("budget", Number(e.target.value))} /></Field>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h2 className="text-3xl font-semibold">Which ceremonies are you planning?</h2>
            <p className="mt-1 text-sm text-muted-foreground">Select all that apply. Dates are optional.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[...CEREMONY_OPTIONS, ...w.ceremonies.map((c) => c.name).filter((n) => !CEREMONY_OPTIONS.includes(n))].map((name) => {
                const c = w.ceremonies.find((x) => x.name === name);
                return (
                  <div key={name} className={cn("rounded-xl border p-3 transition-colors", c ? "border-primary bg-primary-soft/50" : "bg-card")}>
                    <button type="button" onClick={() => toggleCeremony(name)} className="flex w-full items-center justify-between text-left" aria-pressed={!!c}>
                      <span className="font-display text-xl font-semibold">{name}</span>
                      <span className={cn("grid size-5 place-items-center rounded-full border", c && "border-primary bg-primary text-primary-foreground")}>{c && <Check className="size-3" />}</span>
                    </button>
                    {c && <Input type="date" className="mt-2 h-8" aria-label={`${name} date`} value={c.date ?? ""} onChange={(e) => set("ceremonies", w.ceremonies.map((x) => (x.name === name ? { ...x, date: e.target.value || undefined } : x)))} />}
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex gap-2">
              <Input placeholder="Add a custom ceremony (e.g. Roka)" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Custom ceremony" />
              <Button variant="outline" onClick={() => { if (custom.trim() && !w.ceremonies.some((c) => c.name === custom.trim())) { set("ceremonies", [...w.ceremonies, { name: custom.trim() }]); setCustom(""); } }}>Add</Button>
            </div>
            {errors.ceremonies && <p className="mt-2 text-sm text-destructive">{errors.ceremonies}</p>}
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="text-3xl font-semibold">Your wedding preferences</h2>
            <div className="mt-6 space-y-6">
              <div>
                <Label>Wedding style</Label>
                <div className="mt-2 flex flex-wrap gap-2">{STYLES.map((s) => <Chip key={s} on={w.style === s} onClick={() => set("style", s)}>{s}</Chip>)}</div>
              </div>
              <div>
                <Label>Planning priorities</Label>
                <div className="mt-2 flex flex-wrap gap-2">{PLANNING_PRIORITIES.map((p) => <Chip key={p} on={w.priorities.includes(p)} onClick={() => set("priorities", w.priorities.includes(p) ? w.priorities.filter((x) => x !== p) : [...w.priorities, p])}>{p}</Chip>)}</div>
              </div>
              <Field id="ps" label="Planning start date" error={errors.planningStart}><Input id="ps" type="date" className="sm:max-w-xs" value={w.planningStart} onChange={(e) => set("planningStart", e.target.value)} /></Field>
              <Field id="no" label="Notes or special preferences (optional)"><Textarea id="no" value={w.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
            </div>
          </>
        )}

        {step === 3 && (
          <div className="py-6 text-center">
            <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary text-primary-foreground"><Sparkles className="size-7 animate-pulse" /></span>
            <h2 className="mt-5 text-3xl font-semibold">Crafting {w.coupleNames}'s plan</h2>
            <p className="mt-1 text-xs text-muted-foreground">Demo AI — generated from templates using your answers</p>
            <ul className="mx-auto mt-8 max-w-sm space-y-3 text-left">
              {GEN_STEPS.map((g, i) => (
                <li key={g} className={cn("flex items-center gap-3 text-sm transition-opacity", gen >= i ? "opacity-100" : "opacity-30")}>
                  <span className={cn("grid size-6 place-items-center rounded-full", gen > i ? "bg-success text-primary-foreground" : "bg-muted")}>
                    {gen > i ? <Check className="size-3.5" /> : gen === i ? <span className="size-3 animate-spin rounded-full border-2 border-primary/30 border-t-primary" /> : null}
                  </span>{g}
                </li>
              ))}
            </ul>
          </div>
        )}

        {step === 4 && plan && (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-3xl font-semibold">Review your plan</h2>
                <p className="text-sm text-muted-foreground">{plan.milestones.length} milestones · {plan.tasks.length} tasks · {plan.tasks.filter((t) => t.dependsOn.length).length} with dependencies. Edit anything below.</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setStep(3)}><RefreshCw className="size-3.5" />Regenerate plan</Button>
            </div>
            <div className="mt-6 space-y-5">
              {plan.milestones.map((m) => (
                <div key={m.id} className="rounded-xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-display text-xl font-semibold">{m.title}</p>
                    <Input type="date" className="h-8 w-40" aria-label={`${m.title} date`} value={m.targetDate} onChange={(e) => setPlan({ ...plan, milestones: plan.milestones.map((x) => (x.id === m.id ? { ...x, targetDate: e.target.value } : x)) })} />
                  </div>
                  <ul className="mt-3 divide-y">
                    {plan.tasks.filter((t) => t.milestoneId === m.id).map((t) => (
                      <li key={t.id} className="grid gap-2 py-2.5 sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-center">
                        <div className="min-w-0">
                          <Input className="h-8 border-transparent px-1 font-medium shadow-none hover:border-input" value={t.title} aria-label="Task name" onChange={(e) => setPlan({ ...plan, tasks: plan.tasks.map((x) => (x.id === t.id ? { ...x, title: e.target.value } : x)) })} />
                          {t.dependsOn.length > 0 && <p className="flex items-center gap-1 px-1 text-xs text-muted-foreground"><Link2 className="size-3" />after {t.dependsOn.map((d) => plan.tasks.find((x) => x.id === d)?.title).join(", ")}</p>}
                        </div>
                        <Input className="h-8 w-28" value={t.owner} aria-label="Owner" onChange={(e) => setPlan({ ...plan, tasks: plan.tasks.map((x) => (x.id === t.id ? { ...x, owner: e.target.value } : x)) })} />
                        <Input type="date" className="h-8 w-40" value={t.dueDate} aria-label="Due date" onChange={(e) => setPlan({ ...plan, tasks: plan.tasks.map((x) => (x.id === t.id ? { ...x, dueDate: e.target.value } : x)) })} />
                        <Select value={t.priority} onValueChange={(v) => setPlan({ ...plan, tasks: plan.tasks.map((x) => (x.id === t.id ? { ...x, priority: v as Priority } : x)) })}>
                          <SelectTrigger className="h-8 w-28" aria-label="Priority"><PriorityPill priority={t.priority} /></SelectTrigger>
                          <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                        </Select>
                        <Button size="icon" variant="ghost" className="size-8" aria-label="Remove task" onClick={() => setPlan({ ...plan, tasks: plan.tasks.filter((x) => x.id !== t.id).map((x) => ({ ...x, dependsOn: x.dependsOn.filter((d) => d !== t.id) })) })}><Trash2 className="size-4" /></Button>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-xs text-muted-foreground">Target {fmt(m.targetDate)}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {step !== 3 && (
          <div className="mt-8 flex items-center justify-between gap-2 border-t pt-5">
            <Button variant="ghost" onClick={() => (step === 0 ? navigate({ to: mode === "planner" ? "/planner" : "/" }) : setStep(step === 4 ? 2 : step - 1))}><ChevronLeft className="size-4" />{step === 0 ? "Cancel" : step === 4 ? "Edit answers" : "Back"}</Button>
            {step < 2 && <Button onClick={next}>Continue<ChevronRight className="size-4" /></Button>}
            {step === 2 && <Button onClick={next}><Sparkles className="size-4" />Generate plan</Button>}
            {step === 4 && <Button onClick={confirm} disabled={saving || !!savedWeddingId}><Check className="size-4" />{saving ? "Saving..." : savedWeddingId ? "Wedding saved" : mode === "planner" ? "Confirm & open workspace" : "Confirm & open dashboard"}</Button>}
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ id, label, error, children, className }: { id: string; label: string; error?: string; children: React.ReactNode; className?: string }) {
  return <div className={className}><Label htmlFor={id}>{label}</Label><div className="mt-1.5">{children}</div>{error && <p className="mt-1 text-xs text-destructive">{error}</p>}</div>;
}
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} aria-pressed={on} className={cn("rounded-full border px-4 py-1.5 text-sm transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>{children}</button>;
}
