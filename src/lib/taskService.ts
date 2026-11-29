
import { supabase } from "./supabase";
import type { Task } from "./types";


export async function saveSupabaseTask(task: Task): Promise<void> {
  if (!supabase) {
    throw new Error("Supabase is not configured");
  }

  const { data, error } = await supabase.rpc(
    "save_task_with_dependencies",
    {
      p_task: task,
    }
  );

  if (error) throw error;

  if (data !== task.id) {
    throw new Error("Saved task ID does not match");
  }
}


export async function deleteSupabaseTask(id: string, weddingId: string): Promise<void> {
  if (!supabase) throw new Error("Supabase is not configured");

  const { data, error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", id)
    .eq("wedding_id", weddingId)
    .select("id")
    .single();

  if (error) throw error;
  if (!data) throw new Error("Task deletion was not confirmed");
}
