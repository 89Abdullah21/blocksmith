import Link from "next/link";
import { Plus, Monitor, ChevronRight } from "lucide-react";
import { createClient, getClaimsUser } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/item-card";
import { formatRelativeTime } from "@/lib/utils";
import type { Site } from "@/types/database";

export const metadata = { title: "My Sites" };

type SiteRow = Pick<Site, "id" | "name" | "updated_at" | "created_at">;

export default async function SitesPage() {
  const supabase = await createClient();
  const user = await getClaimsUser(supabase);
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
    <div className="anim-enter">
      <div className="mb-[26px] flex flex-wrap items-end gap-4">
        <div className="mr-auto">
          <h1 className="page-title">My sites</h1>
          <p className="text-muted-foreground mt-2">
            Landing pages you’ve put together from blocks.
          </p>
        </div>
        <Button asChild className="h-11 px-5 text-[15px]">
          <Link href="/sites/new">
            <Plus />
            Create site
          </Link>
        </Button>
      </div>

      {sites.length === 0 ? (
        <EmptyState icon={Monitor} title="No sites yet">
          <p className="mt-1.5">Pick one block per section and export a full page.</p>
          <Button asChild className="mt-4" variant="outline" size="sm">
            <Link href="/sites/new">Create your first site</Link>
          </Button>
        </EmptyState>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-3.5">
          {sites.map((site) => (
            <Link
              key={site.id}
              href={`/sites/${site.id}/builder`}
              className="glass hover-lift flex h-full flex-col rounded-[22px] p-2"
            >
              <div
                aria-hidden
                className="border-foreground/[0.09] flex aspect-[16/9] flex-col gap-[6%] overflow-hidden rounded-[14px] border bg-[#FBFAF7] p-[6%] dark:border-white/10"
              >
                <div className="flex items-center gap-[4%]">
                  <i className="h-[7px] w-[18%] rounded-full bg-[#2B2118]" />
                  <i className="ml-auto h-[5px] w-[9%] rounded-full bg-[#D9D3C8]" />
                  <i className="h-[5px] w-[9%] rounded-full bg-[#D9D3C8]" />
                  <i className="h-[11px] w-[12%] rounded-full bg-[#2B2118]" />
                </div>
                <div className="flex flex-1 items-center gap-[6%]">
                  <div className="flex flex-1 flex-col gap-2">
                    <i className="h-2 w-[86%] rounded-full bg-[#2B2118]" />
                    <i className="h-2 w-[58%] rounded-full bg-[#2B2118]" />
                    <i className="h-[5px] w-[72%] rounded-full bg-[#D9D3C8]" />
                  </div>
                  <i className="h-[86%] w-[32%] rounded-lg bg-gradient-to-br from-[#EADBC6] to-[#C9A27E]" />
                </div>
                <div className="flex h-[18%] gap-[4%]">
                  <i className="flex-1 rounded-md bg-[#F1ECE4]" />
                  <i className="flex-1 rounded-md bg-[#F1ECE4]" />
                  <i className="flex-1 rounded-md bg-[#F1ECE4]" />
                </div>
              </div>
              <div className="flex items-center gap-3 px-3 pt-3.5 pb-2.5">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold tracking-[-0.015em]">
                    {site.name}
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-sm">
                    Updated {formatRelativeTime(site.updated_at)}
                  </p>
                </div>
                <span className="border-foreground/[0.09] ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-white/78 dark:border-white/10 dark:bg-white/[0.07]">
                  <ChevronRight className="h-4 w-4" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
