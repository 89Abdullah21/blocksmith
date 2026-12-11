import Link from "next/link";
import { Boxes, Library, Globe, Monitor, ArrowRight, Zap, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const metadata = {
  title: "Blocksmith — Build websites from reusable blocks",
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

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden py-20 md:py-32">
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute left-1/2 top-0 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />
        </div>
        <div className="mx-auto max-w-6xl px-6 text-center">
          <Badge variant="secondary" className="mb-6">
            <Zap className="mr-1.5 h-3 w-3" />
            Free & open source
          </Badge>
          <h1 className="text-balance text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
            Build websites from{" "}
            <span className="text-primary">reusable blocks</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-balance text-lg text-muted-foreground">
            A developer tool for building, organizing, and sharing frontend blocks. Assemble
            complete landing pages with a visual builder and export clean, production-ready HTML.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/signup">
                Get started free
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/explore">Browse community blocks</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Demo preview (placeholder) */}
      <section id="builder" className="bg-muted/40 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight">See it in action</h2>
            <p className="mt-3 text-muted-foreground">
              The live preview updates as you type — no build step needed.
            </p>
          </div>
          <div className="mt-10 overflow-hidden rounded-2xl border bg-background shadow-2xl">
            <div className="flex h-10 items-center gap-1.5 border-b bg-muted/40 px-4">
              <div className="h-3 w-3 rounded-full bg-red-400" />
              <div className="h-3 w-3 rounded-full bg-yellow-400" />
              <div className="h-3 w-3 rounded-full bg-green-400" />
              <span className="ml-2 text-xs text-muted-foreground">Blocksmith Builder</span>
            </div>
            <div className="flex h-[400px] items-center justify-center bg-gradient-to-br from-background to-muted/20">
              <div className="text-center">
                <Boxes className="mx-auto h-16 w-16 text-primary/30" />
                <p className="mt-4 text-muted-foreground">
                  Sign up to try the builder with 24+ starter blocks
                </p>
                <Button asChild className="mt-4" size="sm">
                  <Link href="/signup">Start building →</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight">Three tools, one platform</h2>
            <p className="mt-3 text-muted-foreground">
              Everything a developer needs to build, share, and ship UI faster.
            </p>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {features.map((feature) => (
              <div key={feature.title} className="flex flex-col gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border bg-background shadow-sm">
                  <feature.icon className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold">{feature.title}</h3>
                  <p className="mt-2 text-muted-foreground">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-muted/40 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight">From upload to export in minutes</h2>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => (
              <div key={step.step} className="rounded-xl border bg-background p-6 shadow-sm">
                <span className="text-3xl font-bold text-primary/30">{step.step}</span>
                <h3 className="mt-3 font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tech badges */}
      <section className="py-16">
        <div className="mx-auto max-w-6xl px-6 text-center">
          <p className="text-sm font-medium text-muted-foreground">BUILT WITH</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {["Next.js 16", "React 19", "TypeScript", "Tailwind v4", "Supabase", "shadcn/ui"].map(
              (tech) => (
                <Badge key={tech} variant="outline" className="text-xs">
                  {tech}
                </Badge>
              ),
            )}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t bg-muted/40 py-20">
        <div className="mx-auto max-w-2xl px-6 text-center">
          <Shield className="mx-auto h-10 w-10 text-primary/60" />
          <h2 className="mt-4 text-3xl font-bold tracking-tight">
            Secure by design. Free forever.
          </h2>
          <p className="mt-4 text-muted-foreground">
            All previews run in sandboxed iframes. Your code is private by default. No paid plans
            — ever.
          </p>
          <Button asChild size="lg" className="mt-8">
            <Link href="/signup">
              Create your free account
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
