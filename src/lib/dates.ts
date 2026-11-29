import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";

export const iso = (d: Date) => format(d, "yyyy-MM-dd");
export const today = () => iso(new Date());
export const shift = (date: string, days: number) => iso(addDays(parseISO(date), days));
export const daysBetween = (from: string, to: string) => differenceInCalendarDays(parseISO(to), parseISO(from));
export const daysUntil = (date: string, ref = today()) => daysBetween(ref, date);
export const fmt = (date: string, pattern = "d MMM yyyy") => (date ? format(parseISO(date), pattern) : "—");
export const fmtShort = (date: string) => fmt(date, "d MMM");
export const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n || 0);
export const uid = (p = "id") => `${p}_${Math.random().toString(36).slice(2, 10)}`;
