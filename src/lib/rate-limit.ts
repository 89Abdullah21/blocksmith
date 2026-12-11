"use server";

import { createClient } from "@/lib/supabase/server";

interface RateLimitConfig {
  action: string;
  userId: string;
  maxPerHour: number;
}

export async function checkRateLimit({
  action,
  userId,
  maxPerHour,
}: RateLimitConfig): Promise<{ allowed: boolean; remaining: number }> {
  const supabase = await createClient();
  const windowStart = new Date(Date.now() - 60 * 60 * 1000).toISOString();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any;

  const { count } = await sb
    .from("rate_limits")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("action", action)
    .gte("created_at", windowStart);

  const used = count ?? 0;
  const remaining = Math.max(0, maxPerHour - used);

  if (used >= maxPerHour) {
    return { allowed: false, remaining: 0 };
  }

  // Record this action
  await sb.from("rate_limits").insert({ user_id: userId, action });

  return { allowed: true, remaining: remaining - 1 };
}
