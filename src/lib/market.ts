import type { Quote, VendorProfile } from "./types";

/** Caps used to normalise each ranking metric to 0..1 (values above the cap count as 1). */
export const RANK_CAPS = { weddings: 200, years: 20, portfolioImages: 6, rating: 5 };
export const RANK_WEIGHTS = { weddings: 0.4, years: 0.2, portfolio: 0.2, rating: 0.2 };

/** Share of profile essentials filled in, blended with portfolio image count. */
export function portfolioCompleteness(p: VendorProfile): number {
  const fields = [
    p.businessName,
    p.city,
    ...(!p.cloud ? [p.contactName, p.phone, p.email] : []),
    p.description,
    p.startingPrice > 0 ? "y" : "",
  ];
  const filled = fields.filter((f) => String(f ?? "").trim()).length / fields.length;
  const imgs = Math.min(p.portfolio.length, RANK_CAPS.portfolioImages) / RANK_CAPS.portfolioImages;
  return 0.5 * filled + 0.5 * imgs;
}

export interface RankBreakdown {
  score: number;
  hasRating: boolean;
  parts: { label: string; weight: number; value: number }[];
}

/**
 * Demo credibility score (0–100). Weights: weddings 40%, years 20%, portfolio 20%, rating 20%.
 * Rating counts only when genuine reviews exist; otherwise its weight is spread proportionally over the rest.
 */
export function rankScore(p: VendorProfile): RankBreakdown {
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  const hasRating = p.reviewCount > 0 && typeof p.rating === "number";
  const raw = [
    {
      label: "Weddings completed",
      w: RANK_WEIGHTS.weddings,
      value: clamp(p.weddingsDone / RANK_CAPS.weddings),
    },
    {
      label: "Years of experience",
      w: RANK_WEIGHTS.years,
      value: clamp(p.years / RANK_CAPS.years),
    },
    {
      label: "Portfolio completeness",
      w: RANK_WEIGHTS.portfolio,
      value: clamp(portfolioCompleteness(p)),
    },
    ...(hasRating
      ? [
          {
            label: "Customer rating",
            w: RANK_WEIGHTS.rating,
            value: clamp((p.rating ?? 0) / RANK_CAPS.rating),
          },
        ]
      : []),
  ];
  const total = raw.reduce((s, r) => s + r.w, 0);
  const parts = raw.map((r) => ({ label: r.label, weight: r.w / total, value: r.value }));
  const score = Math.round(parts.reduce((s, r) => s + r.weight * r.value, 0) * 100);
  return { score, hasRating, parts };
}

/** Dates a vendor cannot take: manually blocked dates and accepted bookings; informational events stay available. */
export function busyDates(p: VendorProfile, quotes: Quote[]): Set<string> {
  const s = new Set<string>([
    ...p.blockedDates,
    ...(p.calendarEntries ?? []).filter((e) => e.type === "booking").map((e) => e.date),
  ]);
  quotes
    .filter((q) => q.profileId === p.id && q.status === "Accepted")
    .forEach((q) => s.add(q.eventDate));
  return s;
}

export const isAvailable = (p: VendorProfile, quotes: Quote[], date: string) =>
  !busyDates(p, quotes).has(date);

export function quoteMoney(q: Quote) {
  const agreed = q.status === "Accepted" ? (q.price ?? 0) : 0;
  const received = q.payments.filter((x) => x.status === "Paid").reduce((s, x) => s + x.amount, 0);
  return { agreed, received, pending: Math.max(0, agreed - received) };
}
