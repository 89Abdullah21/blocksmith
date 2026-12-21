import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus, Library, Monitor, Boxes, Star, Globe, ChevronRight, Code2 } from "lucide-react";
import { createClient, getClaimsUser } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Blob } from "@/components/shared/atmosphere";
import { BlockThumb } from "@/components/shared/item-card";
import { formatRelativeTime } from "@/lib/utils";
import type { Item, Site } from "@/types/database";

export const metadata = { title: "Dashboard" };

type ItemRow = Pick<Item, "id" | "name" | "kind" | "slot" | "updated_at">;

async function getDashboardStats(userId: string) {
  const supabase = await createClient();

  const [itemsRes, sitesRes] = await Promise.all([
    supabase.from("items").select("kind").eq("owner_id", userId).is("deleted_at", null),
    supabase
      .from("sites")
      .select("id", { count: "exact" })
      .eq("owner_id", userId)
      .is("deleted_at", null),
  ]);

  const rows = (itemsRes.data ?? []) as Array<{ kind: string }>;
  const blocks = rows.filter((i) => i.kind === "block").length;
  const snippets = rows.filter((i) => i.kind === "snippet").length;

  return {
    totalItems: rows.length,
    blocks,
    snippets,
    sites: sitesRes.count ?? 0,
  };
}

async function getRecentItems(userId: string): Promise<ItemRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("items")
    .select("id, name, kind, slot, updated_at")
    .eq("owner_id", userId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(5);
  return (data ?? []) as ItemRow[];
}

type SiteRow = Pick<Site, "id" | "name" | "updated_at">;

async function getLatestSite(userId: string): Promise<SiteRow | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("sites")
    .select("id, name, updated_at")
    .eq("owner_id", userId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .limit(1);
  return ((data ?? []) as SiteRow[])[0] ?? null;
}

const QUICK_LINKS = [
  { title: "My library", desc: "Browse and manage your items", href: "/library", icon: Library },
  { title: "Explore", desc: "Find community blocks", href: "/explore", icon: Globe },
  { title: "My sites", desc: "Build and export sites", href: "/sites", icon: Monitor },
  { title: "Favorites", desc: "Starred items", href: "/library?filter=favorites", icon: Star },
];

export default async function DashboardPage() {
  const supabase = await createClient();
  const user = await getClaimsUser(supabase);

  if (!user) redirect("/login");

  const [stats, recentItems, latestSite] = await Promise.all([
    getDashboardStats(user.id),
    getRecentItems(user.id),
    getLatestSite(user.id),
  ]);

  const statCards = [
    { label: "Total items", value: stats.totalItems, icon: Library, href: "/library" },
    { label: "Blocks", value: stats.blocks, icon: Boxes, href: "/library?kind=block" },
    { label: "Snippets", value: stats.snippets, icon: Code2, href: "/library?kind=snippet" },
    { label: "Sites", value: stats.sites, icon: Monitor, href: "/sites" },
  ];

  return (
    <div className="anim-enter">
      <div className="mb-[26px] flex flex-wrap items-end gap-4">
        <div className="mr-auto">
          <h1 className="page-title">Dashboard</h1>
          <p className="text-muted-foreground mt-2">
            Welcome back. Here’s what changed in your library.
          </p>
        </div>
        <Button asChild variant="outline" className="h-11 px-5 text-[15px]">
          <Link href="/sites/new">
            <Monitor />
            Create site
          </Link>
        </Button>
        <Button asChild className="h-11 px-5 text-[15px]">
          <Link href="/library/new">
            <Plus />
            New block
          </Link>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-3.5">
        {statCards.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="glass hover-lift block rounded-[20px] px-5 py-[18px]"
          >
            <span className="text-muted-foreground flex items-center gap-3 text-sm">
              {stat.label}
              <span className="border-foreground/[0.09] text-foreground ml-auto flex h-[34px] w-[34px] items-center justify-center rounded-[10px] border bg-white/78 dark:border-white/10 dark:bg-white/[0.07]">
                <stat.icon className="h-4 w-4" />
              </span>
            </span>
            <b className="mt-3 block text-[40px] leading-none font-semibold tracking-[-0.045em]">
              {stat.value}
            </b>
          </Link>
        ))}
      </div>

      <div className="mt-3.5 flex flex-wrap items-start gap-3.5">
        {/* Recent activity */}
        <section className="glass flex-[1_1_520px] rounded-[22px] p-2">
          <div className="flex items-center gap-3 px-4 pt-3.5 pb-2.5">
            <h2 className="section-title">Recent activity</h2>
            <Link
              href="/library"
              className="text-primary ml-auto text-[15px] font-semibold hover:underline"
            >
              View all
            </Link>
          </div>

          {recentItems.length === 0 ? (
            <div className="text-muted-foreground flex flex-col items-center px-5 py-12 text-center">
              <Library className="h-[34px] w-[34px]" />
              <p className="text-foreground mt-2.5 text-[17px] font-semibold">No blocks yet</p>
              <p className="mt-1.5">Your first save becomes version 1.</p>
              <Button asChild className="mt-4" size="sm">
                <Link href="/library/new">
                  <Plus />
                  Create your first block
                </Link>
              </Button>
            </div>
          ) : (
            recentItems.map((item) => (
              <Link
                key={item.id}
                href={`/library/${item.id}`}
                className="flex items-center gap-3.5 rounded-[14px] px-3.5 py-[11px] transition-colors hover:bg-white/78 dark:hover:bg-white/[0.07]"
              >
                <BlockThumb
                  kind={item.kind}
                  slot={item.slot}
                  className="aspect-auto h-[38px] w-[52px] shrink-0 rounded-[9px]"
                />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold">{item.name}</span>
                  <span className="text-muted-foreground block text-[13px] capitalize">
                    {item.kind}
                    {item.slot ? ` · ${item.slot}` : ""}
                  </span>
                </span>
                <span className="text-muted-foreground ml-auto text-[13px] whitespace-nowrap">
                  {formatRelativeTime(item.updated_at)}
                </span>
              </Link>
            ))
          )}
        </section>

        <div className="flex flex-[1_1_340px] flex-col gap-3.5">
          {/* Continue building */}
          <section className="dark glass-dark relative overflow-hidden rounded-[22px] bg-gradient-to-b from-[#16181E]/95 to-[#0A0B0E]/95 p-[22px] text-[#E7E9EE]">
            <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
              <Blob
                tone="indigo"
                strength={0.34}
                style={{ right: -90, top: -90, width: 320, height: 320 }}
              />
              <Blob
                tone="teal"
                strength={0.26}
                style={{ left: -80, bottom: -120, width: 300, height: 300, animationDelay: "-9s" }}
              />
            </div>
            <div className="relative">
              <h2 className="text-sm font-medium text-[#A6ABB5]">
                {latestSite ? "Continue building" : "Build a site"}
              </h2>
              <p className="mt-1.5 text-[22px] font-semibold tracking-[-0.03em] text-white">
                {latestSite ? latestSite.name : "Turn your blocks into a page"}
              </p>
              <p className="mt-3 text-sm text-[#C9CDD4]">
                {latestSite
                  ? `Last edited ${formatRelativeTime(latestSite.updated_at)}`
                  : "Pick one block per section, set a theme and export clean HTML."}
              </p>
              <div className="mt-3 h-[5px] rounded-full bg-white/[0.12]">
                <div
                  className="anim-prog h-[5px] rounded-full bg-gradient-to-r from-[#7E8EFF] to-white"
                  style={{ width: latestSite ? "86%" : "12%" }}
                />
              </div>
              <Button asChild variant="white" size="sm" className="mt-5 h-9 shadow-none">
                <Link href={latestSite ? `/sites/${latestSite.id}/builder` : "/sites/new"}>
                  {latestSite ? "Open builder" : "Create site"}
                  <ChevronRight />
                </Link>
              </Button>
            </div>
          </section>

          {/* Quick links */}
          <section className="glass rounded-[22px] p-2">
            <h2 className="section-title px-4 pt-3.5 pb-2">Jump back in</h2>
            {QUICK_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex items-center gap-3.5 rounded-[14px] px-3.5 py-[11px] transition-colors hover:bg-white/78 dark:hover:bg-white/[0.07]"
              >
                <span className="border-foreground/[0.09] flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] border bg-white/78 dark:border-white/10 dark:bg-white/[0.07]">
                  <link.icon className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[15px] font-semibold">{link.title}</span>
                  <span className="text-muted-foreground block text-[13px]">{link.desc}</span>
                </span>
                <ChevronRight className="text-muted-foreground ml-auto h-4 w-4" />
              </Link>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
