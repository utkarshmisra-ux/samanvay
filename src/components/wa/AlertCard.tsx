import { AlertOctagon, Clock, Link2Off, Store, Sparkles } from "lucide-react";
import type { SmartAlert } from "@/lib/logic";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAskAI, useGo, useOpenTask } from "./workspace";

const icons = { Overdue: AlertOctagon, "Upcoming Deadline": Clock, "Blocked Task": Link2Off, "Vendor Risk": Store };

export function AlertCard({ alert, compact, label }: { alert: SmartAlert; compact?: boolean; label?: string }) {
  const Icon = icons[alert.kind];
  const openTask = useOpenTask();
  const ask = useAskAI();
  const go = useGo();
  const tone = alert.severity === "critical" ? "border-l-destructive bg-destructive-soft/40" : "border-l-warning bg-warning-soft/40";
  return (
    <div className={cn("rounded-lg border border-l-4 p-3 md:p-4", tone)}>
      <div className="flex items-start gap-3">
        <Icon className={cn("mt-0.5 size-4 shrink-0", alert.severity === "critical" ? "text-destructive" : "text-warning")} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{alert.kind} · {alert.severity}</span>
            {label && <span className="rounded-full bg-primary-soft px-2 text-[11px] font-medium text-primary">{label}</span>}
          </div>
          <p className="mt-0.5 font-medium">{alert.title}</p>
          <p className="text-sm text-muted-foreground">{alert.explanation}</p>
          {!compact && <p className="mt-1 text-sm"><span className="font-medium">Next:</span> {alert.action}</p>}
          {!label && (
            <div className="mt-2 flex flex-wrap gap-2">
              {alert.vendorId ? (
                <Button size="sm" variant="outline" onClick={() => go("vendor", alert.vendorId)}>View Vendor</Button>
              ) : alert.taskId ? (
                <Button size="sm" variant="outline" onClick={() => openTask(alert.taskId!)}>View Task</Button>
              ) : null}
              <Button size="sm" variant="ghost" onClick={() => ask(alert.kind === "Blocked Task" ? `What is blocking ${alert.title}?` : alert.kind === "Vendor Risk" ? "Which vendor confirmations are pending?" : "Suggest a recovery plan for overdue tasks.")}>
                <Sparkles className="size-3.5" /> Ask Samanvay
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
