import * as React from "react";
import { cn } from "@/lib/utils";

type BlobTone = "teal" | "blue" | "indigo" | "violet" | "amber" | "orange";

const TONES: Record<BlobTone, string> = {
  teal: "31,184,154",
  blue: "91,124,255",
  indigo: "126,142,255",
  violet: "150,96,255",
  amber: "214,160,84",
  orange: "232,150,90",
};

interface BlobProps {
  tone: BlobTone;
  /** Peak opacity of the bloom, 0–1. */
  strength?: number;
  className?: string;
  style?: React.CSSProperties;
}

/** One drifting colour bloom. Position and size come from `className`/`style`. */
export function Blob({ tone, strength = 0.3, className, style }: BlobProps) {
  const rgb = TONES[tone];
  return (
    <div
      className={cn("blob", className)}
      style={{
        background: `radial-gradient(closest-side, rgba(${rgb},${strength}), rgba(${rgb},0))`,
        ...style,
      }}
    />
  );
}

/** Dot grid for dark sections, faded out with an elliptical mask. */
export function DotGrid({ mask }: { mask: string }) {
  return <div className="dot-grid" style={{ WebkitMaskImage: mask, maskImage: mask }} />;
}

interface AtmosphereProps {
  /** `app` sits behind the signed-in shell; `dark` behind always-dark screens. */
  variant?: "app" | "dark" | "marketing";
  className?: string;
}

/** Fixed, decorative background of soft colour blooms. */
export function Atmosphere({ variant = "app", className }: AtmosphereProps) {
  if (variant === "dark") {
    return (
      <div
        aria-hidden
        className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
      >
        <DotGrid mask="radial-gradient(ellipse 70% 60% at 60% 40%, #000 15%, transparent 75%)" />
        <Blob
          tone="teal"
          strength={0.4}
          style={{ left: "-12%", bottom: "-20%", width: "60%", height: "80%" }}
        />
        <Blob
          tone="indigo"
          strength={0.3}
          style={{
            left: "18%",
            top: "-24%",
            width: "52%",
            height: "70%",
            animationDuration: "24s",
            animationDelay: "-8s",
          }}
        />
        <Blob
          tone="violet"
          strength={0.24}
          style={{
            right: "-10%",
            top: "30%",
            width: "50%",
            height: "70%",
            animationDuration: "18s",
            animationDelay: "-4s",
          }}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden
      className={cn("pointer-events-none fixed inset-0 -z-10 overflow-hidden", className)}
    >
      <Blob
        tone="blue"
        strength={0.24}
        style={{ left: "12%", top: "20%", width: "46%", height: "60%" }}
      />
      <Blob
        tone="teal"
        strength={0.24}
        style={{
          right: "-10%",
          top: "-16%",
          width: "50%",
          height: "66%",
          animationDuration: "26s",
          animationDelay: "-7s",
        }}
      />
      <Blob
        tone="orange"
        strength={0.2}
        style={{
          right: "16%",
          bottom: "-24%",
          width: "44%",
          height: "60%",
          animationDuration: "19s",
          animationDelay: "-3s",
        }}
      />
    </div>
  );
}
