import Link from "next/link";
import { Box } from "lucide-react";
import { Atmosphere } from "@/components/shared/atmosphere";
import { getSupabaseConfigIssue } from "@/lib/env";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const configIssue = getSupabaseConfigIssue();

  return (
    <div className="dark relative flex min-h-dvh flex-col overflow-hidden bg-[#07080B] px-[clamp(16px,5vw,64px)] pt-7 pb-8 text-white">
      <Atmosphere variant="dark" />

      <Link
        href="/"
        className="relative flex items-center gap-[9px] self-start text-lg font-semibold tracking-[-0.025em]"
      >
        <Box className="h-[21px] w-[21px]" strokeWidth={1.9} />
        Blocksmith
      </Link>

      <div className="relative flex flex-1 flex-wrap items-center justify-center gap-[clamp(32px,6vw,96px)] py-9">
        {configIssue ? (
          <div className="glass-dark max-w-md rounded-[26px] p-8 text-center">
            <h1 className="text-xl font-semibold tracking-[-0.02em]">Supabase setup required</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#B8BCC5]">{configIssue}</p>
          </div>
        ) : (
          children
        )}
      </div>

      <p className="relative text-[13px] text-[#A3A8B2]">
        Previews run sandboxed and your library is private until you publish.
      </p>
    </div>
  );
}
