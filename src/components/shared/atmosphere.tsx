import Image from "next/image";
import { cn } from "@/lib/utils";

interface AtmosphereProps {
  /**
   * `marketing` lets more of the photograph through; `app` keeps the surface
   * calmer so dense data stays readable.
   */
  variant?: "marketing" | "app";
  className?: string;
}

export function Atmosphere({ variant = "app", className }: AtmosphereProps) {
  const isMarketing = variant === "marketing";

  return (
    <div
      aria-hidden
      className={cn("pointer-events-none fixed inset-0 -z-10 overflow-hidden", className)}
    >
      <Image
        src="/images/atmosphere.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className={cn(
          "object-cover object-center",
          isMarketing ? "opacity-95 dark:opacity-50" : "opacity-60 dark:opacity-30",
        )}
      />

      {/* Airy wash that keeps the glass surfaces light and text legible. */}
      <div
        className={cn(
          "absolute inset-0",
          isMarketing ? "bg-white/60 dark:bg-slate-950/65" : "bg-white/70 dark:bg-slate-950/80",
        )}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-white/70 via-white/35 to-slate-50/85 dark:from-slate-950/70 dark:via-slate-950/55 dark:to-slate-950/90" />

      {/* Soft colour blooms that echo the photograph. */}
      <div className="absolute -top-40 -left-40 h-[38rem] w-[38rem] rounded-full bg-indigo-300/25 blur-[130px] dark:bg-indigo-500/10" />
      <div className="absolute top-1/4 -right-32 h-[34rem] w-[34rem] rounded-full bg-sky-200/30 blur-[140px] dark:bg-sky-500/10" />
      <div className="absolute -bottom-48 left-1/3 h-[32rem] w-[32rem] rounded-full bg-rose-200/25 blur-[150px] dark:bg-rose-500/5" />
    </div>
  );
}
