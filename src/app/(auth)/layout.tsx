import Link from "next/link";
import { Boxes } from "lucide-react";
import { Atmosphere } from "@/components/shared/atmosphere";
import { getSupabaseConfigIssue } from "@/lib/env";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const configIssue = getSupabaseConfigIssue();

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-4 py-12">
      <Atmosphere variant="marketing" />

      <div className="mb-8 flex flex-col items-center gap-2.5">
        <Link href="/" className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700 text-white shadow-[0_12px_24px_-12px_rgba(15,23,42,0.8)] dark:from-indigo-400 dark:to-indigo-600">
            <Boxes className="h-5 w-5" />
          </span>
          Blocksmith
        </Link>
        <p className="text-muted-foreground text-sm">Build with blocks. Ship faster.</p>
      </div>

      <div className="w-full max-w-sm">
        {configIssue ? (
          <div className="glass rounded-3xl p-6 text-center">
            <h1 className="text-lg font-semibold">Supabase setup required</h1>
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{configIssue}</p>
          </div>
        ) : (
          children
        )}
      </div>

      <p className="text-muted-foreground mt-8 text-center text-xs">
        Secure by design · Your code is private by default
      </p>
    </div>
  );
}
