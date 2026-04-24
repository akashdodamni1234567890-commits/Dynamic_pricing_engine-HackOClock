import { createClient } from "@/lib/supabase/server";

export async function checkRateLimit(
  identifier: string,
  maxRequests: number = 10,
  windowSeconds: number = 60
): Promise<boolean> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase.rpc("check_rate_limit", {
      req_identifier: identifier,
      max_requests: maxRequests,
      window_seconds: windowSeconds,
    });

    if (error) {
      // Fail open — if the function/table doesn't exist yet, allow the request
      console.warn("Rate limit check skipped:", error.message);
      return true;
    }

    return data;
  } catch {
    // Fail open for any unexpected errors
    return true;
  }
}
