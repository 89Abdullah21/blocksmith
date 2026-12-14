import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadItemFragment } from "@/lib/preview/item-fragment";

/**
 * Returns an inlined HTML fragment for one template so the site composer can
 * stack templates without exposing storage credentials to the browser.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ itemId: string }> },
) {
  const { itemId } = await params;
  const versionId = request.nextUrl.searchParams.get("versionId");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const fragment = await loadItemFragment(supabase, itemId, {
    versionId,
    viewerId: user.id,
  });

  if (!fragment) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(fragment, {
    headers: { "Cache-Control": "private, max-age=60" },
  });
}
