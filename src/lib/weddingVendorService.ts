import { supabase } from "./supabase";
import type { Payment, Vendor } from "./types";

interface PaymentRow {
  id: string; wedding_vendor_id: string; description: string; amount: number | string;
  due_date: string; status: Payment["status"]; paid_date: string | null;
}
interface VendorRow {
  id: string; wedding_id: string; name: string; category: Vendor["category"];
  contact_name: string | null; phone: string | null; email: string | null;
  status: Vendor["status"]; quoted_amount: number | string; agreed_amount: number | string;
  ceremony: string | null; notes: string;
}
const client = () => {
  if (!supabase) throw new Error("Supabase is not configured");
  return supabase;
};

export async function loadWeddingVendors(weddingId: string): Promise<Vendor[]> {
  const db = client();
  const vendors: VendorRow[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await db.from("wedding_vendors").select("*")
      .eq("wedding_id", weddingId).order("id").range(offset, offset + 99);
    if (error) throw error;
    vendors.push(...(data ?? []) as VendorRow[]);
    if (!data || data.length < 100) break;
  }
  const payments: PaymentRow[] = [];
  for (let i = 0; i < vendors.length; i += 100) {
    const ids = vendors.slice(i, i + 100).map(v => v.id);
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await db.from("wedding_vendor_payments").select("*")
        .in("wedding_vendor_id", ids).order("id").range(offset, offset + 99);
      if (error) throw error;
      payments.push(...(data ?? []) as PaymentRow[]);
      if (!data || data.length < 100) break;
    }
  }
  return vendors.map(row => ({
    id: row.id, weddingId: row.wedding_id, name: row.name, category: row.category,
    contact: row.contact_name ?? "", phone: row.phone ?? "", email: row.email ?? "",
    status: row.status, quoted: Number(row.quoted_amount), agreed: Number(row.agreed_amount),
    ceremony: row.ceremony ?? undefined, notes: row.notes, documents: [],
    payments: payments.filter(p => p.wedding_vendor_id === row.id).map(mapPayment),
  }));
}

export async function saveWeddingVendor(vendor: Vendor, isNew: boolean) {
  const db = client();
  if (!vendor.name.trim() || ![vendor.agreed, vendor.quoted].every(n => Number.isFinite(n) && n >= 0))
    throw new Error("Check vendor name and amounts");
  const fields = {
    name: vendor.name.trim(), category: vendor.category, contact_name: vendor.contact.trim() || null,
    phone: vendor.phone.trim() || null, email: vendor.email.trim() || null, status: vendor.status,
    quoted_amount: vendor.quoted, agreed_amount: vendor.agreed, ceremony: vendor.ceremony || null,
    notes: vendor.notes,
  };
  const query = isNew
    ? db.from("wedding_vendors").insert({ ...fields, id: vendor.id, wedding_id: vendor.weddingId })
    : db.from("wedding_vendors").update(fields).eq("id", vendor.id).eq("wedding_id", vendor.weddingId);
  const { data, error } = await query.select("id").single();
  if (error) throw error;
  if (data?.id !== vendor.id) throw new Error("Vendor save was not confirmed");
}

export async function deleteWeddingVendor(id: string, weddingId: string) {
  const { data, error } = await client().from("wedding_vendors").delete()
    .eq("id", id).eq("wedding_id", weddingId).select("id").single();
  if (error) {
    if (error.code === "23503") throw new Error("Unlink this vendor's tasks before deleting it");
    throw error;
  }
  if (data?.id !== id) throw new Error("Vendor deletion was not confirmed");
}

function mapPayment(row: PaymentRow): Payment {
  return { id: row.id, description: row.description, amount: Number(row.amount),
    dueDate: row.due_date, status: row.status, paidDate: row.paid_date ?? undefined };
}

/** Manual reference records only; no quote/payment transaction workflow. */
export async function saveVendorPayment(vendorId: string, payment: Payment, isNew: boolean): Promise<Payment> {
  if (!payment.description.trim() || !Number.isFinite(payment.amount) || payment.amount <= 0 || !payment.dueDate)
    throw new Error("Add a description, positive amount and due date");
  const db = client();
  const fields = {
    description: payment.description.trim(), amount: payment.amount, due_date: payment.dueDate,
    status: payment.status, paid_date: payment.status === "Paid" ? payment.paidDate || payment.dueDate : null,
  };
  const query = isNew
    ? db.from("wedding_vendor_payments").insert({ ...fields, id: payment.id, wedding_vendor_id: vendorId })
    : db.from("wedding_vendor_payments").update(fields).eq("id", payment.id).eq("wedding_vendor_id", vendorId);
  const { data, error } = await query.select("*").single();
  if (error) throw error;
  if (data?.id !== payment.id) throw new Error("Payment record save was not confirmed");
  return mapPayment(data as PaymentRow);
}

export async function deleteVendorPayment(vendorId: string, id: string) {
  const { data, error } = await client().from("wedding_vendor_payments").delete()
    .eq("id", id).eq("wedding_vendor_id", vendorId).select("id").single();
  if (error) throw error;
  if (data?.id !== id) throw new Error("Payment record deletion was not confirmed");
}
