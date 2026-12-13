import Link from "next/link";
import {
  ArrowRight,
  Boxes,
  Check,
  Globe,
  Image as ImageIcon,
  Layers,
  Library,
  Lock,
  Monitor,
  MousePointer2,
  Palette,
  Shield,
  Sparkles,
  Type,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollPath } from "@/components/marketing/scroll-path";

export const metadata = {
  title: "Build websites from reusable blocks",
};

const features = [
  {
    icon: Library,
    title: "Personal library",
    description:
      "Keep every reusable snippet, block and component in one place. Full version history, live preview, and powerful search.",
  },
  {
    icon: Globe,
    title: "Community feed",
    description:
      "Browse thousands of open-source blocks built by the community. Save, fork, and remix anything you find.",
  },
  {
    icon: Monitor,
    title: "Visual site builder",
    description:
      "Assemble a complete landing page from your blocks in minutes. One theme, instant preview, clean export.",
  },
];

const steps = [
  {
    step: "01",
    title: "Upload or create",
    description: "Drop in HTML files, a ZIP, or write code directly in the Monaco editor.",
  },
  {
    step: "02",
    title: "Preview live",
    description: "See your block render instantly in a sandboxed iframe at any device width.",
  },
  {
    step: "03",
    title: "Assemble a site",
    description: "Pick one block per section, set your theme, and build a full landing page.",
  },
  {
    step: "04",
    title: "Export & deploy",
    description: "Download a clean ZIP with index.html + credits. Host anywhere for free.",
  },
];

const stack = ["Next.js 16", "React 19", "TypeScript", "Tailwind CSS v4", "Supabase", "shadcn/ui"];

const blockList = [
  { icon: PanelTopIcon, label: "Header / Nav", tone: "bg-indigo-100 text-indigo-600" },
  { icon: Sparkles, label: "Hero section", tone: "bg-sky-100 text-sky-600" },
  { icon: Layers, label: "Feature grid", tone: "bg-emerald-100 text-emerald-600" },
  { icon: Palette, label: "Pricing table", tone: "bg-amber-100 text-amber-600" },
  { icon: Type, label: "Testimonials", tone: "bg-rose-100 text-rose-600" },
];

function PanelTopIcon({ className }: { className?: string }) {
  return <Monitor className={className} />;
}

export default function HomePage() {
  return (
    <ScrollPath>
      {/* Hero */}
      <section className="relative overflow-hidden pt-20 pb-12 sm:pt-28">
        <div data-path-side="right" className="mx-auto max-w-6xl px-6 text-center">
          <div className="glass-subtle text-muted-foreground mx-auto inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium">
            <span className="bg-primary/10 text-primary flex h-5 w-5 items-center justify-center rounded-full">
              <Zap className="h-3 w-3" />
            </span>
            Free &amp; open source — no credit card
          </div>

          <h1 className="mx-auto mt-7 max-w-4xl text-4xl leading-[1.05] font-semibold tracking-[-0.035em] text-balance sm:text-6xl lg:text-7xl">
            Build websites from{" "}
            <span className="bg-gradient-to-r from-indigo-600 via-sky-500 to-slate-900 bg-clip-text text-transparent dark:from-indigo-300 dark:via-sky-300 dark:to-white">
              reusable blocks
            </span>
          </h1>

          <p className="text-muted-foreground mx-auto mt-6 max-w-2xl text-base leading-relaxed text-balance sm:text-lg">
            A developer tool for building, organizing, and sharing frontend blocks. Assemble
            complete landing pages with a visual builder and export clean, production-ready HTML.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" className="w-full rounded-full px-7 sm:w-auto">
              <Link href="/signup">
                Get started free
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="w-full rounded-full px-7 sm:w-auto"
            >
              <Link href="/explore">Browse community blocks</Link>
            </Button>
          </div>

          <div className="text-muted-foreground mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs">
            {["No credit card required", "Open source forever", "Export clean HTML"].map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Builder preview */}
      <section id="builder" className="relative py-16 sm:py-20">
        <div data-path-side="left" className="mx-auto max-w-6xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              See it in action
            </h2>
            <p className="text-muted-foreground mt-3">
              Compose sections, tune the theme, and preview instantly — no build step needed.
            </p>
          </div>

          <div className="glass-strong hover-lift mt-10 overflow-hidden rounded-3xl p-2 sm:p-2.5">
            {/* Window chrome */}
            <div className="flex h-10 items-center gap-2 px-2">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
              </div>
              <div className="text-muted-foreground mx-auto hidden h-6 w-full max-w-xs items-center justify-center gap-1.5 rounded-lg border border-white/60 bg-white/55 text-[11px] sm:flex dark:border-white/10 dark:bg-white/5">
                <Lock className="h-3 w-3" />
                blocksmith.app/builder
              </div>
              <div className="w-6" />
            </div>

            <div className="grid gap-2 lg:grid-cols-[200px_1fr_190px]">
              {/* Blocks panel */}
              <div className="hidden rounded-2xl border border-white/60 bg-white/50 p-3 lg:block dark:border-white/10 dark:bg-white/5">
                <p className="text-muted-foreground px-1 text-[10px] font-semibold tracking-[0.14em] uppercase">
                  Blocks
                </p>
                <div className="mt-2 space-y-1.5">
                  {blockList.map((block) => (
                    <div
                      key={block.label}
                      className="text-muted-foreground hover:text-foreground flex items-center gap-2 rounded-xl px-2 py-2 text-xs font-medium transition-colors hover:bg-white/70 dark:hover:bg-white/10"
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-lg ${block.tone} dark:bg-white/10 dark:text-white`}
                      >
                        <block.icon className="h-3.5 w-3.5" />
                      </span>
                      {block.label}
                    </div>
                  ))}
                </div>
                <div className="text-muted-foreground mt-3 rounded-xl border border-dashed border-white/80 p-2.5 text-center text-[10px] dark:border-white/15">
                  <MousePointer2 className="mx-auto mb-1 h-3.5 w-3.5" />
                  Drag a block onto the canvas
                </div>
              </div>

              {/* Canvas */}
              <div className="relative overflow-hidden rounded-2xl border border-white/70 bg-gradient-to-br from-white via-white/90 to-slate-100 p-5 shadow-inner sm:p-8 dark:border-white/10 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
                <div className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full bg-indigo-300/30 blur-3xl dark:bg-indigo-500/20" />
                <div className="relative">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-indigo-500">
                        <Boxes className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-xs font-semibold tracking-tight">Northwind Studio</span>
                    </div>
                    <div className="text-muted-foreground hidden items-center gap-3 text-[10px] font-medium sm:flex">
                      <span>Work</span>
                      <span>About</span>
                      <span className="rounded-full bg-slate-900 px-2.5 py-1 text-white dark:bg-indigo-500">
                        Contact
                      </span>
                    </div>
                  </div>

                  <div className="mx-auto mt-10 max-w-md text-center">
                    <p className="text-primary text-[10px] font-semibold tracking-[0.2em] uppercase">
                      Design, built better
                    </p>
                    <p className="mt-3 text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-3xl">
                      A calmer way to ship your next landing page.
                    </p>
                    <p className="text-muted-foreground mx-auto mt-3 max-w-xs text-xs leading-relaxed">
                      Reusable sections, one consistent theme, and an export that stays clean.
                    </p>
                    <div className="mt-5 flex items-center justify-center gap-2">
                      <span className="rounded-full bg-slate-900 px-3.5 py-1.5 text-[10px] font-medium text-white dark:bg-indigo-500">
                        Start building
                      </span>
                      <span className="text-muted-foreground rounded-full border border-white/70 bg-white/70 px-3.5 py-1.5 text-[10px] font-medium dark:border-white/15 dark:bg-white/5">
                        View blocks
                      </span>
                    </div>
                  </div>

                  <div className="mt-10 grid grid-cols-3 gap-2">
                    {[
                      { icon: Layers, label: "Sections" },
                      { icon: Palette, label: "Theme" },
                      { icon: ImageIcon, label: "Assets" },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="rounded-xl border border-white/70 bg-white/60 p-2.5 text-center dark:border-white/10 dark:bg-white/5"
                      >
                        <item.icon className="text-primary mx-auto h-3.5 w-3.5" />
                        <p className="text-muted-foreground mt-1.5 text-[10px] font-medium">
                          {item.label}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Theme panel */}
              <div className="hidden rounded-2xl border border-white/60 bg-white/50 p-3 lg:block dark:border-white/10 dark:bg-white/5">
                <p className="text-muted-foreground px-1 text-[10px] font-semibold tracking-[0.14em] uppercase">
                  Theme
                </p>
                <div className="mt-3 space-y-3">
                  <div>
                    <p className="text-muted-foreground text-[10px]">Accent</p>
                    <div className="mt-1.5 flex gap-1.5">
                      <span className="h-5 w-5 rounded-full bg-indigo-500 ring-2 ring-white ring-offset-1 dark:ring-slate-900" />
                      <span className="h-5 w-5 rounded-full bg-sky-400" />
                      <span className="h-5 w-5 rounded-full bg-emerald-400" />
                      <span className="h-5 w-5 rounded-full bg-rose-400" />
                    </div>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-[10px]">Radius</p>
                    <div className="mt-1.5 h-1.5 rounded-full bg-white/80 dark:bg-white/10">
                      <div className="bg-primary h-1.5 w-2/3 rounded-full" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-5 rounded-lg bg-white/70 dark:bg-white/5" />
                    <div className="h-5 rounded-lg bg-white/70 dark:bg-white/5" />
                    <div className="h-5 rounded-lg bg-white/70 dark:bg-white/5" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {["24+ starter blocks", "Unlimited versions", "One-click ZIP export"].map((item) => (
              <span
                key={item}
                className="glass-subtle text-muted-foreground inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs"
              >
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-16 sm:py-20">
        <div data-path-side="right" className="mx-auto max-w-6xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              Three tools, one platform
            </h2>
            <p className="text-muted-foreground mt-3">
              Everything a developer needs to build, share, and ship UI faster.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {features.map((feature) => (
              <div key={feature.title} className="glass hover-lift rounded-3xl p-6">
                <div className="text-primary flex h-11 w-11 items-center justify-center rounded-2xl border border-white/70 bg-gradient-to-br from-white to-slate-100 shadow-sm dark:border-white/10 dark:from-white/10 dark:to-white/5">
                  <feature.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 text-lg font-semibold tracking-tight">{feature.title}</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-16 sm:py-20">
        <div data-path-side="left" className="mx-auto max-w-6xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              From upload to export in minutes
            </h2>
            <p className="text-muted-foreground mt-3">
              A short, focused workflow — no lock-in and no build pipeline to maintain.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <div key={step.step} className="glass hover-lift relative rounded-3xl p-6">
                <div className="flex items-center justify-between">
                  <span className="text-primary flex h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-white/70 text-xs font-semibold shadow-sm dark:border-white/10 dark:bg-white/10">
                    {step.step}
                  </span>
                  {index < steps.length - 1 && (
                    <ArrowRight className="text-muted-foreground/40 hidden h-4 w-4 lg:block" />
                  )}
                </div>
                <h3 className="mt-5 font-semibold tracking-tight">{step.title}</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stack */}
      <section className="py-12">
        <div data-path-side="right" className="mx-auto max-w-6xl px-6 text-center">
          <p className="text-muted-foreground text-xs font-semibold tracking-[0.18em] uppercase">
            Built with
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {stack.map((tech) => (
              <Badge
                key={tech}
                variant="outline"
                className="text-muted-foreground rounded-full border-white/70 bg-white/45 px-3.5 py-1.5 text-xs font-medium backdrop-blur-md dark:border-white/10 dark:bg-white/5"
              >
                {tech}
              </Badge>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 py-16 sm:py-20">
        <div
          data-path-end
          className="glass-strong relative mx-auto max-w-4xl overflow-hidden rounded-[2rem] px-6 py-14 text-center sm:px-12"
        >
          <div className="pointer-events-none absolute -top-16 -left-16 h-56 w-56 rounded-full bg-indigo-300/30 blur-3xl dark:bg-indigo-500/15" />
          <div className="pointer-events-none absolute -right-10 -bottom-20 h-56 w-56 rounded-full bg-sky-300/30 blur-3xl dark:bg-sky-500/10" />
          <div className="relative">
            <span className="text-primary mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/70 bg-white/70 shadow-sm dark:border-white/10 dark:bg-white/10">
              <Shield className="h-6 w-6" />
            </span>
            <h2 className="mt-6 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              Secure by design. Free forever.
            </h2>
            <p className="text-muted-foreground mx-auto mt-4 max-w-xl">
              All previews run in sandboxed iframes. Your code is private by default. No paid plans
              — ever.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="w-full rounded-full px-7 sm:w-auto">
                <Link href="/signup">
                  Create your free account
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="w-full rounded-full px-7 sm:w-auto"
              >
                <Link href="/explore">Explore the community</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </ScrollPath>
  );
}
