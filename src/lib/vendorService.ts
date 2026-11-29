import { supabase } from "./supabase";
import {
  MARKET_CATEGORIES,
  type PortfolioItem,
  type VendorCalendarEntry,
  type VendorProfile,
} from "./types";

export const VENDOR_BUCKET = "vendor-portfolios";
export const PROFILE_COLUMNS =
  "id,business_name,category,city,contact_name,phone,email,years_experience,weddings_completed,description,starting_price,verified";
const PORTFOLIO_COLUMNS = "id,vendor_profile_id,image_url,caption,display_order";
const CALENDAR_COLUMNS = "id,vendor_profile_id,event_date,title,event_type";

interface BusinessRow {
  id: string;
  business_name: string;
  category: VendorProfile["category"];
  city: string;
  contact_name?: string;
  phone?: string | null;
  email?: string | null;
  years_experience: number;
  weddings_completed: number;
  description: string;
  starting_price: number | string;
  verified: boolean;
}
export interface PortfolioRow {
  id: string;
  vendor_profile_id: string;
  image_url: string;
  caption: string;
  display_order: number;
}
interface CalendarRow {
  id: string;
  vendor_profile_id: string;
  event_date: string;
  title: string;
  event_type: VendorCalendarEntry["type"];
}

export function vendorError(error: unknown): string {
  return error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
    ? error.message
    : "Unable to save vendor data. Please try again.";
}

export async function requireVendorAccount(expectedId: string) {
  if (!supabase) throw new Error("Supabase is not configured");
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user || user.id !== expectedId)
    throw new Error("Your account changed. Please sign in again.");
  return supabase;
}

export async function requireOwnedVendor(ownerId: string, vendorId: string) {
  const client = await requireVendorAccount(ownerId);
  const { data, error } = await client
    .from("vendor_profiles")
    .select("id")
    .eq("owner_id", ownerId)
    .eq("id", vendorId)
    .eq("is_demo", false)
    .single();
  if (error) throw error;
  if (!data) throw new Error("Business is not available to this account");
  return client;
}

export function mapPortfolio(row: PortfolioRow): PortfolioItem {
  return { id: row.id, url: row.image_url, caption: row.caption, displayOrder: row.display_order };
}
function mapBusiness(row: BusinessRow): VendorProfile {
  return {
    id: row.id,
    cloud: true,
    businessName: row.business_name,
    category: row.category,
    city: row.city,
    contactName: row.contact_name ?? "",
    phone: row.phone ?? "",
    email: row.email ?? "",
    years: Number(row.years_experience),
    weddingsDone: Number(row.weddings_completed),
    description: row.description,
    startingPrice: Number(row.starting_price),
    verified: row.verified,
    portfolio: [],
    blockedDates: [],
    events: [],
    reviewCount: 0,
  };
}
export function withVendorCalendar(
  profile: VendorProfile,
  entries: VendorCalendarEntry[],
): VendorProfile {
  return {
    ...profile,
    calendarEntries: entries,
    blockedDates: entries.filter((e) => e.type === "blocked").map((e) => e.date),
    events: entries
      .filter((e) => e.type === "event")
      .map(({ id, date, title }) => ({ id, date, title })),
  };
}

async function loadPortfolio(vendorId: string): Promise<PortfolioItem[]> {
  if (!supabase) throw new Error("Supabase is not configured");
  const rows: PortfolioItem[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await supabase
      .from("vendor_portfolio")
      .select(PORTFOLIO_COLUMNS)
      .eq("vendor_profile_id", vendorId)
      .order("display_order")
      .order("id")
      .range(offset, offset + 99);
    if (error) throw error;
    rows.push(...((data ?? []) as PortfolioRow[]).map(mapPortfolio));
    if (!data || data.length < 100) return rows;
  }
}

export async function loadOwnVendor(ownerId: string): Promise<VendorProfile | null> {
  const client = await requireVendorAccount(ownerId);
  const { data, error } = await client
    .from("vendor_profiles")
    .select(PROFILE_COLUMNS)
    .eq("owner_id", ownerId)
    .eq("is_demo", false)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const profile = mapBusiness(data as BusinessRow);
  const portfolio = await loadPortfolio(profile.id);
  const entries: VendorCalendarEntry[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data: rows, error: calendarError } = await client
      .from("vendor_calendar_events")
      .select(CALENDAR_COLUMNS)
      .eq("vendor_profile_id", profile.id)
      .order("event_date")
      .order("id")
      .range(offset, offset + 99);
    if (calendarError) throw calendarError;
    entries.push(...((rows ?? []) as CalendarRow[]).map(mapCalendar));
    if (!rows || rows.length < 100) break;
  }
  return withVendorCalendar({ ...profile, portfolio }, entries);
}

/** Explicit whitelist: never spread a form/model into an INSERT or UPDATE. */
export async function saveVendorBusiness(
  ownerId: string,
  form: VendorProfile,
  existingId?: string,
): Promise<VendorProfile> {
  const client = await requireVendorAccount(ownerId);
  if (
    !MARKET_CATEGORIES.includes(form.category) ||
    ![form.years, form.weddingsDone, form.startingPrice].every(
      (n) => Number.isFinite(n) && n >= 0,
    ) ||
    !Number.isInteger(form.years) ||
    !Number.isInteger(form.weddingsDone)
  )
    throw new Error("Check category, price, and experience values");
  const fields = {
    business_name: form.businessName.trim(),
    category: form.category,
    city: form.city.trim(),
    contact_name: form.contactName.trim(),
    phone: form.phone.trim() || null,
    email: form.email.trim() || null,
    years_experience: form.years,
    weddings_completed: form.weddingsDone,
    description: form.description.trim(),
    starting_price: form.startingPrice,
  };
  const query = existingId
    ? client
        .from("vendor_profiles")
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq("id", existingId)
        .eq("owner_id", ownerId)
        .eq("is_demo", false)
    : client
        .from("vendor_profiles")
        .insert({ ...fields, owner_id: ownerId, verified: false, is_demo: false });
  const { data, error } = await query.select(PROFILE_COLUMNS).single();
  if (error) {
    if (error.code === "23505")
      throw new Error("This account already has a business. Refresh to load it before editing.");
    throw error;
  }
  if (!data) throw new Error("Business save was not confirmed");
  return mapBusiness(data as BusinessRow);
}

function mapCalendar(row: CalendarRow): VendorCalendarEntry {
  return { id: row.id, date: row.event_date, title: row.title, type: row.event_type };
}
export async function saveVendorCalendar(
  ownerId: string,
  vendorId: string,
  entry: VendorCalendarEntry,
  isNew: boolean,
): Promise<VendorCalendarEntry> {
  if (entry.type !== "event" && entry.type !== "blocked")
    throw new Error("Booking records cannot be changed manually");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) throw new Error("Choose a calendar date");
  const client = await requireOwnedVendor(ownerId, vendorId);
  const fields = { event_date: entry.date, title: entry.title.trim(), event_type: entry.type };
  const query = isNew
    ? client.from("vendor_calendar_events").insert({ ...fields, vendor_profile_id: vendorId })
    : client
        .from("vendor_calendar_events")
        .update(fields)
        .eq("id", entry.id)
        .eq("vendor_profile_id", vendorId)
        .in("event_type", ["event", "blocked"]);
  const { data, error } = await query.select(CALENDAR_COLUMNS).single();
  if (error) throw error;
  if (!data) throw new Error("Calendar save was not confirmed");
  return mapCalendar(data as CalendarRow);
}
export async function deleteVendorCalendar(
  ownerId: string,
  vendorId: string,
  entryId: string,
): Promise<void> {
  const client = await requireOwnedVendor(ownerId, vendorId);
  const { data, error } = await client
    .from("vendor_calendar_events")
    .delete()
    .eq("id", entryId)
    .eq("vendor_profile_id", vendorId)
    .in("event_type", ["event", "blocked"])
    .select("id")
    .single();
  if (error) throw error;
  if (!data) throw new Error("Calendar deletion was not confirmed");
}

export async function loadVendorCatalog(accountId: string): Promise<VendorProfile[]> {
  const client = await requireVendorAccount(accountId);
  const result: VendorProfile[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await client.rpc("step119_vendor_catalog", {
      p_limit: 100,
      p_offset: offset,
    });
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Unexpected vendor catalog response");
    for (const row of data as BusinessRow[]) {
      const profile = mapBusiness(row);
      profile.portfolio = await loadPortfolio(profile.id);
      result.push(profile);
    }
    if (data.length < 100) return result;
  }
}
export async function loadVendorBusyDates(
  accountId: string,
  vendorId: string,
  from: string,
  to = from,
): Promise<string[]> {
  const client = await requireVendorAccount(accountId);
  const { data, error } = await client.rpc("step119_vendor_busy_dates", {
    p_vendor_profile_id: vendorId,
    p_from: from,
    p_to: to,
  });
  if (error) throw error;
  if (
    !Array.isArray(data) ||
    data.some((d) => typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d))
  )
    throw new Error("Unexpected availability response");
  return data as string[];
}
