import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Frosted form card used by every auth screen. */
export function AuthCard({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "glass-dark anim-rise w-full max-w-[430px] flex-[1_1_340px] rounded-[26px] bg-gradient-to-b from-white/[0.11] to-white/[0.04] px-[30px] py-[34px] [animation-delay:0.1s]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function AuthTitle({ children }: { children: React.ReactNode }) {
  return (
    <h1 className="text-[clamp(30px,3vw,40px)] leading-[1.04] font-semibold tracking-[-0.045em]">
      {children}
    </h1>
  );
}

export function AuthLede({ children }: { children: React.ReactNode }) {
  return <p className="mt-2.5 text-[15.5px] text-[#B8BCC5]">{children}</p>;
}

/** "or with email" style divider. */
export function AuthDivider({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-[22px] flex items-center gap-3 text-[13px] text-[#A3A8B2] before:h-px before:flex-1 before:bg-white/[0.12] after:h-px after:flex-1 after:bg-white/[0.12]">
      {children}
    </div>
  );
}

export function FieldError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return <p className="mt-1.5 text-sm text-[#FF9EA1]">{children}</p>;
}

/** Large statement beside the form, with one word drawn as a selected element. */
export function AuthAside({
  before,
  highlight,
  after,
  children,
  className,
}: {
  before: string;
  highlight: string;
  after: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("anim-rise relative flex-[1_1_420px] [animation-delay:0.25s]", className)}>
      <p className="max-w-[560px] text-[clamp(32px,3.8vw,56px)] leading-[1.04] font-semibold tracking-[-0.048em]">
        {before}{" "}
        <span className="sel-box">
          {highlight}
          <i aria-hidden />
          <i aria-hidden />
          <i aria-hidden />
          <i aria-hidden />
        </span>{" "}
        {after}
      </p>
      {children}
    </div>
  );
}

export function AsidePoint({ children }: { children: React.ReactNode }) {
  return (
    <div className="glass-dark flex items-center gap-3 rounded-2xl px-4 py-3.5">
      <span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-lg bg-[#3DDC97]/[0.18] text-[#3DDC97]">
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
      <span>{children}</span>
    </div>
  );
}

const MINI_ROWS = ["Header", "Hero", "Features", "Pricing", "Footer"];

/** Small decorative builder preview shown beside the sign-in form. */
export function MiniBuilder() {
  return (
    <div
      aria-hidden
      className="glass-dark anim-float mt-11 hidden h-[300px] max-w-[620px] gap-2.5 rounded-[22px] p-2.5 text-[#E7E9EE] [animation-duration:7s] min-[921px]:flex"
    >
      <div className="flex flex-1 flex-col gap-3.5 rounded-[15px] bg-[#FBFAF7] p-5 text-[#2B2118]">
        <div className="flex gap-3 text-xs text-[#6B5E52]">
          <b className="mr-auto text-[13px] text-[#2B2118]">Northwind</b>
          <span>Shop</span>
          <span>About</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <div className="text-[22px] leading-[1.05] font-semibold tracking-[-0.035em]">
              Coffee roasted the week you order it
            </div>
            <div className="mt-3 inline-block rounded-full bg-[#2B2118] px-3 py-1.5 text-xs font-semibold text-[#FBFAF7]">
              Shop beans
            </div>
          </div>
          <div className="flex h-32 w-[100px] shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#EADBC6] to-[#C9A27E]">
            <div className="h-20 w-[50px] rounded-[7px] bg-[#2B2118]" />
          </div>
        </div>
        <div className="flex gap-2">
          <div className="h-[52px] flex-1 rounded-[10px] bg-[#F1ECE4]" />
          <div className="h-[52px] flex-1 rounded-[10px] bg-[#F1ECE4]" />
          <div className="h-[52px] flex-1 rounded-[10px] bg-[#F1ECE4]" />
        </div>
      </div>
      <div className="flex w-[180px] shrink-0 flex-col gap-1.5 text-[13px]">
        <b className="p-1.5">Sections</b>
        {MINI_ROWS.map((row) => (
          <div
            key={row}
            className={cn(
              "flex min-h-[38px] items-center rounded-[11px] border px-3.5",
              row === "Hero"
                ? "border-white/[0.28] bg-white/[0.13] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                : "border-white/[0.07] bg-white/[0.05]",
            )}
          >
            {row}
          </div>
        ))}
      </div>
    </div>
  );
}
