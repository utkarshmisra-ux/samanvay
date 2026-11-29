import { useState, type ReactNode } from "react";
import { BadgeCheck, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import type { QuoteStatus, VendorProfile } from "@/lib/types";
import { rankScore } from "@/lib/market";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const pill =
  "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium";

export function QuotePill({ status }: { status: QuoteStatus }) {
  const map: Record<QuoteStatus, string> = {
    Pending: "bg-warning-soft text-warning",
    Sent: "bg-primary-soft text-primary",
    Accepted: "bg-success-soft text-success",
    Rejected: "bg-destructive-soft text-destructive",
  };
  return (
    <span className={cn(pill, map[status])}>{status === "Pending" ? "Requested" : status}</span>
  );
}

export function VerifyPill({ p }: { p: VendorProfile }) {
  return p.verified ? (
    <span className={cn(pill, "bg-success-soft text-success")}>
      <BadgeCheck className="size-3" />
      Documents verified
    </span>
  ) : (
    <span className={cn(pill, "bg-muted text-muted-foreground")}>Not verified · self-reported</span>
  );
}

export function ScoreBadge({ p, className }: { p: VendorProfile; className?: string }) {
  const r = rankScore(p);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg bg-gold-soft px-2 py-1 text-xs",
        className,
      )}
      title={
        p.cloud
          ? "Profile score based on available business information"
          : "Demo credibility score based on experience, portfolio and reviews"
      }
    >
      <span className="font-display text-lg font-semibold leading-none">{r.score}</span>
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {p.cloud ? "profile score" : "demo score"}
      </span>
    </span>
  );
}

export function ScoreBreakdown({ p }: { p: VendorProfile }) {
  const r = rankScore(p);
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">
          {p.cloud ? "Profile score" : "Demo credibility score"}
        </p>
        <span className="font-display text-3xl font-semibold">
          {r.score}
          <span className="text-base text-muted-foreground">/100</span>
        </span>
      </div>
      <ul className="mt-3 space-y-2">
        {r.parts.map((x) => (
          <li key={x.label} className="text-xs">
            <div className="flex justify-between">
              <span>
                {x.label}{" "}
                <span className="text-muted-foreground">({Math.round(x.weight * 100)}%)</span>
              </span>
              <span>{Math.round(x.value * 100)}%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${x.value * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex gap-1.5 text-[11px] text-muted-foreground">
        <Info className="mt-0.5 size-3 shrink-0" />
        {p.cloud
          ? "Reviews unavailable. Scoring uses available profile information. "
          : r.hasRating
            ? `Includes ${p.reviewCount} customer reviews.`
            : "No customer reviews yet, so the rating share is spread over the other factors."}{" "}
        Wedding counts and photos are supplied by the vendor.
      </p>
    </div>
  );
}

/** Wraps a trigger with a confirm step. */
export function Confirm({
  title,
  body,
  onConfirm,
  children,
  action = "Confirm",
}: {
  title: string;
  body: string;
  onConfirm: () => void;
  children: (open: () => void) => ReactNode;
  action?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {children(() => setOpen(true))}
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirm}>{action}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
