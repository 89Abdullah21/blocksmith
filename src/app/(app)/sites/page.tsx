import Link from "next/link";
import { Plus, Monitor, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatRelativeTime } from "@/lib/utils";
import type { Site } from "@/types/database";

export const metadata = { title: "My Sites" };

type SiteRow = Pick<Site, "id" | "name" | "updated_at" | "created_at">;

export default async function SitesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: rawSites } = await supabase
    .from("sites")
    .select("id, name, updated_at, created_at")
    .eq("owner_id", user.id)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(50);

  const sites = (rawSites ?? []) as SiteRow[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Sites</h1>
          <p className="text-muted-foreground">
            {sites.length} site{sites.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Button asChild>
          <Link href="/sites/new">
            <Plus className="mr-2 h-4 w-4" />
            Create your own site
          </Link>
        </Button>
      </div>

      {sites.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-20">
          <Monitor className="text-muted-foreground/40 mb-4 h-10 w-10" />
          <p className="text-muted-foreground">No sites yet.</p>
          <Button asChild className="mt-4" variant="outline">
            <Link href="/sites/new">Create your first site</Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sites.map((site) => (
            <Link key={site.id} href={`/sites/${site.id}/builder`}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <div className="bg-muted/40 flex h-32 items-center justify-center rounded-t-xl border-b">
                  <Monitor className="text-primary/30 h-10 w-10" />
                </div>
                <CardContent className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-1 text-sm font-medium">{site.name}</p>
                    <Lock className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
                  </div>
                  <p className="text-muted-foreground mt-1.5 text-[10px]">
                    Updated {formatRelativeTime(site.updated_at)}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
