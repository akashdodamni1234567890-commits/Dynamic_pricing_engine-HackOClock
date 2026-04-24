import { createClient } from "@/lib/supabase/server";

export async function enqueueJob(payload: any): Promise<string | null> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("enqueue_job", {
    job_payload: payload,
  });

  if (error) {
    console.error("Failed to enqueue job:", error);
    return null;
  }

  return data;
}
