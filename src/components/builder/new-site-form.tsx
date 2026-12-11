"use client";

import { useActionState } from "react";
import { Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createSiteAction } from "@/app/actions/sites";
import { cn } from "@/lib/utils";

const LAYOUTS = [
  {
    id: "blank",
    label: "Blank",
    description: "Start from scratch with no sections.",
    sections: [],
  },
  {
    id: "landing",
    label: "Landing Page",
    description: "Header → Hero → Features → Pricing → Testimonials → CTA → Footer",
    sections: ["header", "hero", "features", "pricing", "testimonials", "cta", "footer"],
  },
  {
    id: "saas",
    label: "SaaS",
    description: "Header → Announcement Hero → Features → Stats → Pricing → CTA → Footer",
    sections: ["header", "hero", "features", "stats", "pricing", "cta", "footer"],
  },
  {
    id: "portfolio",
    label: "Portfolio",
    description: "Minimal header → Split hero → Feature list → Newsletter CTA → Footer",
    sections: ["header", "hero", "features", "cta", "footer"],
  },
  {
    id: "agency",
    label: "Agency / Business",
    description: "Glass header → Dark hero → Logo cloud → Features → Testimonials → CTA → Footer",
    sections: ["header", "hero", "features", "testimonials", "cta", "footer"],
  },
] as const;

import * as React from "react";

export function NewSiteForm() {
  const [state, action, pending] = useActionState(createSiteAction, {});
  const [layout, setLayout] = React.useState<string>("landing");

  return (
    <form action={action} className="space-y-6">
      {state.error && (
        <div className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {state.error}
        </div>
      )}

      <input type="hidden" name="layout" value={layout} />

      <div className="space-y-1.5">
        <Label htmlFor="name">Site name *</Label>
        <Input
          id="name"
          name="name"
          placeholder="My Portfolio"
          required
          maxLength={120}
          autoFocus
        />
      </div>

      <div className="space-y-2">
        <Label>Starting layout</Label>
        <div className="grid gap-3">
          {LAYOUTS.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLayout(l.id)}
              className={cn(
                "flex items-start gap-4 rounded-lg border p-4 text-left transition-colors hover:border-primary/50",
                layout === l.id && "border-primary bg-primary/5",
              )}
            >
              <div
                className={cn(
                  "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
                  layout === l.id ? "bg-primary/10" : "bg-muted",
                )}
              >
                <Monitor
                  className={cn(
                    "h-4 w-4",
                    layout === l.id ? "text-primary" : "text-muted-foreground",
                  )}
                />
              </div>
              <div>
                <p className="text-sm font-medium">{l.label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{l.description}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => history.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create site"}
        </Button>
      </div>
    </form>
  );
}
