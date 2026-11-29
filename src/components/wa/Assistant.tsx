import { useEffect, useRef, useState } from "react";
import { ArrowRight, Bot, Check, Pencil, Send, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { useStore, useWeddingData } from "@/lib/store";
import { respond, COUPLE_PROMPTS, PLANNER_PROMPTS } from "@/lib/ai/mockEngine";
import { fmt, uid } from "@/lib/dates";
import type { ChatMessage, Proposal } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIntent, useOpenTask, useWorkspace } from "./workspace";

const EMPTY: ChatMessage[] = [];

export function Assistant() {
  const { weddingId, role } = useWorkspace();
  const { wedding, tasks, vendors } = useWeddingData(weddingId);
  const messages = useStore((s) => (weddingId ? s.chats[weddingId] : undefined)) ?? EMPTY;
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const pending = useIntent((s) => s.prompt);
  const prompts = role === "planner" ? PLANNER_PROMPTS : COUPLE_PROMPTS;

  const send = (text: string) => {
    if (!text.trim() || !wedding || typing) return;
    const st = useStore.getState();
    st.pushChat(wedding.id, { id: uid("c"), role: "user", text: text.trim() });
    setInput("");
    setTyping(true);
    setTimeout(() => {
      const s = useStore.getState();
      const reply = respond(text, { wedding, tasks: s.tasks.filter((t) => t.weddingId === wedding.id), vendors: s.vendors.filter((v) => v.weddingId === wedding.id) });
      s.pushChat(wedding.id, { id: uid("c"), role: "assistant", ...reply });
      setTyping(false);
    }, 700 + Math.random() * 500);
  };

  useEffect(() => {
    if (pending && wedding) { useIntent.getState().set({ prompt: null }); send(pending); }
  }, [pending, wedding?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length, typing]);

  if (!wedding) return null;
  return (
    <div className="flex h-[calc(100dvh-11rem)] flex-col md:h-[calc(100dvh-8.5rem)] fade-up">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h1 className="text-3xl font-semibold md:text-4xl">Samanvay Assistant</h1>
          <p className="text-sm text-muted-foreground">Context: {wedding.coupleNames} · {tasks.length} tasks · {vendors.length} vendors</p>
        </div>
        <span className="shrink-0 rounded-full bg-gold-soft px-2.5 py-1 text-[11px] font-medium">Demo AI · rule-based</span>
      </div>

      <div className="card-surface flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 md:p-6">
          {messages.length === 0 && (
            <div className="mx-auto max-w-lg py-8 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-primary-soft text-primary"><Sparkles className="size-5" /></span>
              <p className="mt-3 font-display text-2xl font-semibold">How can I help with {wedding.coupleNames}?</p>
              <p className="mt-1 text-sm text-muted-foreground">I read this wedding's tasks and vendors to answer. I can suggest changes, but I never change anything — or contact anyone — without your approval.</p>
            </div>
          )}
          {messages.map((m) => <Bubble key={m.id} m={m} weddingId={wedding.id} />)}
          {typing && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="grid size-7 place-items-center rounded-full bg-primary text-primary-foreground"><Bot className="size-4" /></span>
              <span className="flex gap-1 rounded-2xl bg-muted px-3 py-3">{[0, 1, 2].map((i) => <span key={i} className="size-1.5 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${i * 120}ms` }} />)}</span>
            </div>
          )}
          <div ref={endRef} />
        </div>
        <div className="border-t p-3">
          <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
            {prompts.map((p) => <button key={p} onClick={() => send(p)} className="whitespace-nowrap rounded-full border bg-background px-3 py-1 text-xs hover:bg-muted">{p}</button>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2">
            <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about deadlines, risks, dependencies…" aria-label="Message" />
            <Button type="submit" size="icon" disabled={!input.trim() || typing} aria-label="Send"><Send className="size-4" /></Button>
          </form>
        </div>
      </div>
    </div>
  );
}

function Bubble({ m, weddingId }: { m: ChatMessage; weddingId: string }) {
  const openTask = useOpenTask();
  if (m.role === "user") return <div className="flex justify-end"><p className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground">{m.text}</p></div>;
  const tone = { info: "border-l-primary", warning: "border-l-warning", critical: "border-l-destructive", success: "border-l-success" };
  return (
    <div className="flex gap-2">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><Bot className="size-4" /></span>
      <div className="min-w-0 max-w-[90%] space-y-2">
        <p className="rounded-2xl rounded-tl-sm bg-muted px-4 py-2.5 text-sm">{m.text}</p>
        {m.cards?.map((c, i) => (
          <div key={i} className={cn("rounded-lg border border-l-4 bg-card p-3 text-sm", tone[c.tone ?? "info"])}>
            <p className="font-medium">{c.title}</p>
            <p className="text-xs text-muted-foreground">{c.detail}</p>
            {c.taskId && <button onClick={() => openTask(c.taskId!)} className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">View task <ArrowRight className="size-3" /></button>}
          </div>
        ))}
        {m.proposal && <ChangeProposal p={m.proposal} msgId={m.id} weddingId={weddingId} />}
      </div>
    </div>
  );
}

function ChangeProposal({ p, msgId, weddingId }: { p: Proposal; msgId: string; weddingId: string }) {
  const [editing, setEditing] = useState(false);
  const [to, setTo] = useState(p.to);
  const st = useStore.getState();
  
const approve = async () => {
  const task = useStore.getState().tasks.find(
    (t) => t.id === p.taskId
  );

  if (!task) {
    toast.error("That task no longer exists.");
    return;
  }

  try {
    await st.upsertTask({
      ...task,
      dueDate: to,
    });

    st.updateChat(weddingId, msgId, {
      proposal: {
        ...p,
        to,
        state: "approved",
      },
    });

    toast.success(`Moved "${p.taskTitle}" to ${fmt(to)}`);
  } catch (error: unknown) {
    console.error("Failed to update task:", error);
    toast.error("Unable to reschedule task. Please try again.");
  }
};

  return (
    <div className="rounded-xl border-2 border-gold/60 bg-gold-soft/40 p-4 text-sm">
      <p className="text-xs font-semibold uppercase tracking-wider text-gold">Proposed update</p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-muted-foreground">Task</dt><dd className="font-medium">{p.taskTitle}</dd>
        <dt className="text-muted-foreground">Current</dt><dd>{fmt(p.from)}</dd>
        <dt className="text-muted-foreground">Proposed</dt>
        <dd>{editing && p.state === "pending" ? <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 w-44" aria-label="Proposed date" /> : <span className="font-medium">{fmt(to)}</span>}</dd>
        <dt className="text-muted-foreground">Reason</dt><dd>{p.reason}</dd>
      </dl>
      {p.state === "pending" ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={approve}><Check className="size-3.5" />Approve changes</Button>
          <Button size="sm" variant="outline" onClick={() => { st.updateChat(weddingId, msgId, { proposal: { ...p, state: "rejected" } }); toast("Proposal rejected"); }}><X className="size-3.5" />Reject</Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing((e) => !e)}><Pencil className="size-3.5" />{editing ? "Done editing" : "Edit proposal"}</Button>
        </div>
      ) : (
        <p className={cn("mt-3 text-xs font-medium", p.state === "approved" ? "text-success" : "text-muted-foreground")}>{p.state === "approved" ? "✓ Approved and applied" : "Rejected — no changes made"}</p>
      )}
    </div>
  );
}
