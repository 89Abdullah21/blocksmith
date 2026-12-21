import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { untrustedFileHeaders } from "@/lib/files/download";
import { bakeVisualTextOverrides, hasVisualTextOverrides } from "@/lib/visual-editor/text";
import type { Item, ItemVersion } from "@/types/database";

type ItemRow = Pick<Item, "id" | "owner_id" | "current_version_id" | "visibility">;
type VersionRow = Pick<ItemVersion, "storage_prefix" | "file_manifest">;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ itemId: string }> },
) {
  const { itemId } = await params;
  const path = request.nextUrl.searchParams.get("path");
  if (!path) return NextResponse.json({ error: "Missing path" }, { status: 400 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: rawItem } = await supabase
    .from("items")
    .select("id, owner_id, current_version_id, visibility")
    .eq("id", itemId)
    .is("deleted_at", null)
    .single();

  const item = rawItem as ItemRow | null;
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Access control: owner always; public items allowed; unlisted allowed; private requires ownership
  const isOwner = user?.id === item.owner_id;
  if (item.visibility === "private" && !isOwner) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!item.current_version_id) {
    return NextResponse.json({ error: "No version" }, { status: 404 });
  }

  const { data: rawVersion } = await supabase
    .from("item_versions")
    .select("storage_prefix, file_manifest")
    .eq("id", item.current_version_id)
    .single();

  const version = rawVersion as VersionRow | null;
  if (!version) return NextResponse.json({ error: "Version not found" }, { status: 404 });

  // Verify path is in manifest
  const entry = version.file_manifest.find((f) => f.path === path);
  if (!entry) return NextResponse.json({ error: "File not found" }, { status: 404 });

  const storagePath = `${version.storage_prefix}/${path}`;
  const { data: fileData, error: storageError } = await supabase.storage
    .from("item-files")
    .download(storagePath);

  if (storageError || !fileData) {
    return NextResponse.json({ error: "File unavailable" }, { status: 404 });
  }

  const buffer = await fileData.arrayBuffer();
  let body: BodyInit = buffer;
  if (/\.html?$/i.test(entry.path) || entry.mime === "text/html") {
    const html = new TextDecoder().decode(buffer);
    if (hasVisualTextOverrides(html)) {
      body = bakeVisualTextOverrides(html);
    }
  }
  // Uploaded files are untrusted: always a download, never rendered inline on
  // this origin, and never with the uploader-supplied MIME type.
  return new NextResponse(body, { headers: untrustedFileHeaders(entry.path) });
}
