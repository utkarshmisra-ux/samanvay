
import { supabase } from "./supabase";
import type { Wedding } from "./types";

export async function createSupabaseWedding(wedding: Wedding) {
  if (!supabase) {
    throw new Error("Supabase is not configured");
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;

  if (!user) {
    throw new Error("Please sign in before creating a wedding");
  }

  const { data, error } = await supabase
    .from("weddings")
    .insert({
      owner_id: user.id,
      couple_names: wedding.coupleNames,
      client_name: wedding.clientName || null,
      contact_email: wedding.contactEmail || null,
      wedding_date: wedding.date,
      location: wedding.location,
      guests: wedding.guests,
      budget: wedding.budget,
      style: wedding.style,
      planning_start: wedding.planningStart,
      ceremonies: wedding.ceremonies,
      priorities: wedding.priorities,
      notes: wedding.notes || null,
    })
    .select("id")
    .single();

  if (error) throw error;

  return data.id as string;
}

import type { GeneratedPlan } from "./planGenerator";

export async function createSupabaseWeddingWithPlan(
  wedding: Wedding,
  plan: GeneratedPlan
): Promise<string> {
  if (!supabase) {
    throw new Error("Supabase is not configured");
  }

  const { data, error } = await supabase.rpc(
    "create_wedding_with_plan",
    {
      p_wedding: wedding,
      p_milestones: plan.milestones,
      p_tasks: plan.tasks,
    }
  );

  if (error) throw error;

  if (!data || typeof data !== "string") {
    throw new Error("Wedding creation returned an invalid ID");
  }

  return data;
}

export async function updateSupabaseWedding(
  weddingId: string,
  changes: Partial<Wedding>
): Promise<void> {
  if (!supabase) {
    throw new Error("Supabase is not configured");
  }

  const updates: Record<string, unknown> = {};

  if (changes.coupleNames !== undefined)
    updates.couple_names = changes.coupleNames;

  if (changes.date !== undefined)
    updates.wedding_date = changes.date;

  if (changes.location !== undefined)
    updates.location = changes.location;

  if (changes.guests !== undefined)
    updates.guests = changes.guests;

  if (changes.budget !== undefined)
    updates.budget = changes.budget;

  if (changes.clientName !== undefined) updates.client_name = changes.clientName || null;
  if (changes.contactEmail !== undefined) updates.contact_email = changes.contactEmail || null;
  if (changes.style !== undefined) updates.style = changes.style;
  if (changes.planningStart !== undefined) updates.planning_start = changes.planningStart;
  if (changes.ceremonies !== undefined) updates.ceremonies = changes.ceremonies;
  if (changes.priorities !== undefined) updates.priorities = changes.priorities;
  if (changes.notes !== undefined) updates.notes = changes.notes || null;

  if (Object.keys(updates).length === 0) return;

  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError) throw authError;
  if (!authData.user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("weddings")
    .update(updates)
    .eq("id", weddingId)
    .eq("owner_id", authData.user.id)
    .select("id")
    .single();

  if (error) throw error;
  if (!data) throw new Error("Wedding update was not confirmed");
}
