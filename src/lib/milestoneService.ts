import { supabase } from "./supabase";
import type { Milestone } from "./types";

export async function saveSupabaseMilestone(milestone: Milestone): Promise<void> {
  if (!supabase) throw new Error("Supabase is not configured");
  // RLS permits only the wedding owner to insert/update these records.
  const { data, error } = await supabase
    .from("milestones")
    .upsert({
      id: milestone.id,
      wedding_id: milestone.weddingId,
      title: milestone.title,
      description: milestone.description,
      target_date: milestone.targetDate || null,
    })
    .select("id")
    .single();
  if (error) throw error;
  if (data?.id !== milestone.id) throw new Error("Milestone save was not confirmed");
}
