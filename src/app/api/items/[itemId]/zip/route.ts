import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { createClient } from "@/lib/supabase/server";
import { rateLimitIp, rateLimitUser } from "@/lib/rate-limit";
import { bakeVisualTextOverrides, hasVisualTextOverrides } from "@/lib/visual-editor/text";
import type { FileManifestEntry, Item, ItemVersion } from "@/types/database";

type ItemRow = Pick<Item, "id" | "owner_id" | "current_version_id" | "visibility" | "name">;
type VersionRow = Pick<
  ItemVersion,
  "id" | "item_id" | "number" | "storage_prefix" | "file_manifest"
>;

function safeZipPath(filePath: string): string {
  return filePath
    .replace(/\\/g, "/")
    .split("/")
    .filter((part) => part && part !== "." && part !== "..")
    .join("/");
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ itemId: string }> },
) {
  const { itemId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const rateLimit = user
    ? await rateLimitUser("zip-download", user.id, 30)
    : await rateLimitIp("zip-download", request, 15);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many downloads — please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSec) } },
    );
  }

  const { data: rawItem } = await supabase
    .from("items")
    .select("id, owner_id, current_version_id, visibility, name")
    .eq("id", itemId)
    .is("deleted_at", null)
    .single();

  const item = rawItem as ItemRow | null;
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isOwner = user?.id === item.owner_id;
  if (item.visibility === "private" && !isOwner) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const requestedVersionId = request.nextUrl.searchParams.get("versionId");
  const versionId = requestedVersionId ?? item.current_version_id;
  if (!versionId) return NextResponse.json({ error: "No version" }, { status: 404 });

  const { data: rawVersion } = await supabase
    .from("item_versions")
    .select("id, item_id, number, storage_prefix, file_manifest")
    .eq("id", versionId)
    .eq("item_id", itemId)
    .maybeSingle();

  const version = rawVersion as VersionRow | null;
  if (!version) return NextResponse.json({ error: "Version not found" }, { status: 404 });

  const manifest: FileManifestEntry[] = Array.isArray(version.file_manifest)
    ? version.file_manifest
    : [];

  const zip = new JSZip();
  let added = 0;

  await Promise.all(
    manifest.map(async (entry) => {
      const zipPath = safeZipPath(entry.path);
      if (!zipPath) return;
      const { data } = await supabase.storage
        .from("item-files")
        .download(`${version.storage_prefix}/${entry.path}`);
      if (!data) return;
      const buffer = await data.arrayBuffer();
      if (/\.html?$/i.test(entry.path) || entry.mime === "text/html") {
        const html = new TextDecoder().decode(buffer);
        if (hasVisualTextOverrides(html)) {
          zip.file(zipPath, new TextEncoder().encode(bakeVisualTextOverrides(html)));
          added += 1;
          return;
        }
      }
      zip.file(zipPath, buffer);
      added += 1;
    }),
  );

  if (added === 0) {
    return NextResponse.json({ error: "No files available" }, { status: 404 });
  }

  const archive = await zip.generateAsync({ type: "arraybuffer" });
  const slug =
    item.name
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "template";

  return new NextResponse(archive, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}-v${version.number}.zip"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
