import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus, Library, Monitor, Boxes, Star, Globe } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Item } from "@/types/database";

export const metadata = { title: "Dashboard" };

type ItemRow = Pick<Item, "id" | "name" | "kind" | "slot" | "updated_at">;

async function getDashboardStats(userId: string) {
  const supabase = await createClient();

  const [itemsRes, sitesRes] = await Promise.all([
    supabase
      .from("items")
      .select("kind")
      .eq("owner_id", userId)
      .is("deleted_at", null),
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

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [stats, recentItems] = await Promise.all([
    getDashboardStats(user.id),
    getRecentItems(user.id),
  ]);

  const statCards = [
    { label: "Total items", value: stats.totalItems, icon: Library, href: "/library" },
    { label: "Blocks", value: stats.blocks, icon: Boxes, href: "/library?kind=block" },
    { label: "Snippets", value: stats.snippets, icon: Globe, href: "/library?kind=snippet" },
    { label: "Sites", value: stats.sites, icon: Monitor, href: "/sites" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Welcome back! Here&apos;s an overview.</p>
        </div>
        <div className="flex gap-2">
          <Button asChild>
            <Link href="/library/new">
              <Plus className="mr-2 h-4 w-4" />
              New Block
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/sites">
              <Monitor className="mr-2 h-4 w-4" />
              New Site
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Link key={stat.label} href={stat.href}>
            <Card className="transition-shadow hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.label}
                </CardTitle>
                <stat.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Recent items */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent activity</h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/library">View all</Link>
          </Button>
        </div>

        {recentItems.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Library className="mb-4 h-10 w-10 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">No items yet.</p>
              <Button asChild className="mt-4" size="sm">
                <Link href="/library/new">
                  <Plus className="mr-2 h-4 w-4" />
                  Create your first block
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {recentItems.map((item) => (
              <Link key={item.id} href={`/library/${item.id}`}>
                <div className="flex items-center justify-between rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-accent/50">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10">
                      {item.kind === "block" ? (
                        <Boxes className="h-4 w-4 text-primary" />
                      ) : (
                        <Library className="h-4 w-4 text-primary" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-xs text-muted-foreground capitalize">
                        {item.kind}
                        {item.slot ? ` · ${item.slot}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(item.updated_at).toLocaleDateString()}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Quick links */}
      <div>
        <h2 className="mb-4 text-lg font-semibold">Quick links</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "My Library",
              desc: "Browse and manage your items",
              href: "/library",
              icon: Library,
            },
            { title: "Explore", desc: "Find community blocks", href: "/explore", icon: Globe },
            {
              title: "My Sites",
              desc: "Build and export sites",
              href: "/sites",
              icon: Monitor,
            },
            {
              title: "Favorites",
              desc: "Starred items",
              href: "/library?filter=favorites",
              icon: Star,
            },
          ].map((link) => (
            <Link key={link.href} href={link.href}>
              <Card className="transition-shadow hover:shadow-md">
                <CardContent className="flex items-center gap-4 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                    <link.icon className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{link.title}</p>
                    <p className="text-xs text-muted-foreground">{link.desc}</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
