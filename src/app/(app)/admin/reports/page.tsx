import { notFound } from "next/navigation";
import Link from "next/link";
import { Flag, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { formatRelativeTime } from "@/lib/utils";
import { ReportActions } from "@/components/admin/report-actions";
import type { Report } from "@/types/database";

type ReportRow = Pick<
  Report,
  "id" | "item_id" | "reporter_id" | "reason" | "details" | "status" | "created_at"
>;

export const metadata = { title: "Admin — Reports" };

export default async function AdminReportsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // Check admin status
  const { data: rawProfile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();

  if (!(rawProfile as { is_admin: boolean } | null)?.is_admin) notFound();

  const { data: rawReports } = await supabase
    .from("reports")
    .select("id, item_id, reporter_id, reason, details, status, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  const reports = (rawReports ?? []) as ReportRow[];

  const statusVariant: Record<string, "default" | "secondary" | "outline"> = {
    open: "default",
    actioned: "secondary",
    dismissed: "outline",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Flag className="h-5 w-5 text-primary" />
        <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
        <Badge variant="secondary">{reports.filter((r) => r.status === "open").length} open</Badge>
      </div>

      {reports.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16">
          <Flag className="mb-3 h-8 w-8 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">No reports yet.</p>
        </div>
      ) : (
        <div className="rounded-xl border divide-y">
          {reports.map((report) => (
            <div key={report.id} className="flex items-start justify-between gap-4 px-4 py-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={statusVariant[report.status] ?? "outline"}>
                    {report.status}
                  </Badge>
                  <Badge variant="outline" className="capitalize">
                    {report.reason.replace("_", " ")}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatRelativeTime(report.created_at)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Item:</span>
                  <Link
                    href={`/explore/${report.item_id}`}
                    className="font-mono hover:text-foreground flex items-center gap-1"
                  >
                    {report.item_id.slice(0, 8)}…
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
                {report.details && (
                  <p className="text-sm text-muted-foreground line-clamp-2">{report.details}</p>
                )}
              </div>
              <ReportActions reportId={report.id} currentStatus={report.status} itemId={report.item_id} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
