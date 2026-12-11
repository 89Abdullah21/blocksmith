import type { BlockJson } from "@/types/database";

export interface StarterBlock {
  slug: string;
  blockJson: BlockJson;
  html: string;
}

// --- HEADERS ---

const headerGlass: StarterBlock = {
  slug: "header-glass",
  blockJson: {
    standard: "1.0",
    name: "Glass Header",
    slot: "header",
    runtime: "html",
    description: "Translucent sticky header with mobile menu.",
    tags: ["glassmorphism", "sticky"],
    fields: [
      { key: "logoText", label: "Logo text", type: "text", default: "Acme" },
      {
        key: "links",
        label: "Navigation links",
        type: "list",
        max: 6,
        item: [
          { key: "label", label: "Label", type: "text" },
          { key: "href", label: "URL", type: "url" },
        ],
        default: [
          { label: "Features", href: "#features" },
          { label: "Pricing", href: "#pricing" },
          { label: "About", href: "#about" },
        ],
      },
      { key: "ctaLabel", label: "CTA text", type: "text", default: "Get started" },
      { key: "ctaHref", label: "CTA URL", type: "url", default: "#" },
    ],
  },
  html: `<header data-block="header" class="sticky top-0 z-50 w-full bg-surface/80 backdrop-blur-md border-b border-line">
  <div class="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
    <a href="#" class="text-xl font-heading font-bold text-primary">{{logoText}}</a>
    <details class="group md:hidden">
      <summary class="list-none cursor-pointer p-2 rounded-md hover:bg-surface-alt">
        <span class="block h-0.5 w-5 bg-ink mb-1 group-open:rotate-45 group-open:translate-y-1.5 transition-transform"></span>
        <span class="block h-0.5 w-5 bg-ink mb-1 group-open:opacity-0 transition-opacity"></span>
        <span class="block h-0.5 w-5 bg-ink group-open:-rotate-45 group-open:-translate-y-1.5 transition-transform"></span>
      </summary>
      <div class="absolute left-0 right-0 top-full bg-surface border-b border-line px-4 py-4 flex flex-col gap-3">
        {{#links}}<a href="{{href}}" class="text-sm text-ink hover:text-primary">{{label}}</a>{{/links}}
        <a href="{{ctaHref}}" class="inline-flex items-center justify-center rounded-brand bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:opacity-90">{{ctaLabel}}</a>
      </div>
    </details>
    <nav class="hidden md:flex items-center gap-6">
      {{#links}}<a href="{{href}}" class="text-sm text-muted hover:text-ink transition-colors">{{label}}</a>{{/links}}
    </nav>
    <a href="{{ctaHref}}" class="hidden md:inline-flex items-center justify-center rounded-brand bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:opacity-90 transition-opacity">{{ctaLabel}}</a>
  </div>
</header>`,
};

const headerMinimal: StarterBlock = {
  slug: "header-minimal",
  blockJson: {
    standard: "1.0",
    name: "Minimal Header",
    slot: "header",
    runtime: "html",
    description: "Clean minimal header with logo and links.",
    tags: ["minimal", "clean"],
    fields: [
      { key: "logoText", label: "Logo text", type: "text", default: "Brand" },
      {
        key: "links",
        label: "Links",
        type: "list",
        max: 5,
        item: [
          { key: "label", label: "Label", type: "text" },
          { key: "href", label: "URL", type: "url" },
        ],
        default: [
          { label: "Home", href: "#" },
          { label: "About", href: "#about" },
          { label: "Contact", href: "#contact" },
        ],
      },
    ],
  },
  html: `<header data-block="header" class="w-full border-b border-line bg-surface">
  <div class="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
    <span class="font-heading font-bold text-lg text-ink">{{logoText}}</span>
    <nav class="flex items-center gap-6">
      {{#links}}<a href="{{href}}" class="text-sm text-muted hover:text-ink transition-colors">{{label}}</a>{{/links}}
    </nav>
  </div>
</header>`,
};

// --- HEROES ---

const heroCentered: StarterBlock = {
  slug: "hero-centered",
  blockJson: {
    standard: "1.0",
    name: "Centered Hero",
    slot: "hero",
    runtime: "html",
    description: "Large centered hero with headline, subtext, and dual CTAs.",
    tags: ["centered", "gradient"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Build faster, ship better" },
      { key: "subtext", label: "Subtext", type: "textarea", default: "The all-in-one platform for modern developers. Start free, scale instantly." },
      { key: "primaryLabel", label: "Primary CTA text", type: "text", default: "Get started free" },
      { key: "primaryHref", label: "Primary CTA URL", type: "url", default: "#" },
      { key: "secondaryLabel", label: "Secondary CTA text", type: "text", default: "See demo" },
      { key: "secondaryHref", label: "Secondary CTA URL", type: "url", default: "#" },
    ],
  },
  html: `<section data-block="hero" class="bg-surface py-24 px-4 text-center">
  <div class="mx-auto max-w-3xl">
    <h1 class="text-5xl font-heading font-bold text-ink leading-tight mb-6">{{headline}}</h1>
    <p class="text-lg text-muted max-w-xl mx-auto mb-10">{{subtext}}</p>
    <div class="flex flex-col sm:flex-row gap-4 justify-center">
      <a href="{{primaryHref}}" class="inline-flex items-center justify-center rounded-brand bg-primary px-8 py-3 font-medium text-on-primary hover:opacity-90 transition-opacity">{{primaryLabel}}</a>
      <a href="{{secondaryHref}}" class="inline-flex items-center justify-center rounded-brand border border-line px-8 py-3 font-medium text-ink hover:bg-surface-alt transition-colors">{{secondaryLabel}}</a>
    </div>
  </div>
</section>`,
};

const heroSplit: StarterBlock = {
  slug: "hero-split",
  blockJson: {
    standard: "1.0",
    name: "Split Hero",
    slot: "hero",
    runtime: "html",
    description: "Two-column hero with text left and image right.",
    tags: ["split", "image"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Your product headline here" },
      { key: "subtext", label: "Subtext", type: "textarea", default: "Describe your product value proposition in one or two sentences." },
      { key: "ctaLabel", label: "CTA text", type: "text", default: "Start now" },
      { key: "ctaHref", label: "CTA URL", type: "url", default: "#" },
      { key: "image", label: "Hero image", type: "image", default: { src: "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&q=80", alt: "Hero image" } },
    ],
  },
  html: `<section data-block="hero" class="bg-surface py-16 px-4">
  <div class="mx-auto max-w-6xl grid md:grid-cols-2 gap-12 items-center">
    <div>
      <h1 class="text-4xl font-heading font-bold text-ink leading-tight mb-4">{{headline}}</h1>
      <p class="text-muted text-lg mb-8">{{subtext}}</p>
      <a href="{{ctaHref}}" class="inline-flex items-center justify-center rounded-brand bg-primary px-7 py-3 font-medium text-on-primary hover:opacity-90 transition-opacity">{{ctaLabel}}</a>
    </div>
    <div class="rounded-brand overflow-hidden shadow-lg">
      <img src="{{image.src}}" alt="{{image.alt}}" class="w-full h-80 object-cover">
    </div>
  </div>
</section>`,
};

const heroDark: StarterBlock = {
  slug: "hero-dark",
  blockJson: {
    standard: "1.0",
    name: "Dark Hero",
    slot: "hero",
    runtime: "html",
    description: "Dark-bg hero with gradient text headline.",
    tags: ["dark", "gradient"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Next-generation platform" },
      { key: "subtext", label: "Subtext", type: "textarea", default: "Built for speed. Designed for developers." },
      { key: "ctaLabel", label: "CTA text", type: "text", default: "Get started" },
      { key: "ctaHref", label: "CTA URL", type: "url", default: "#" },
    ],
  },
  html: `<section data-block="hero" class="bg-ink py-24 px-4 text-center">
  <div class="mx-auto max-w-3xl">
    <h1 class="text-5xl font-heading font-bold leading-tight mb-6 text-on-primary">{{headline}}</h1>
    <p class="text-muted text-lg mb-10 max-w-xl mx-auto">{{subtext}}</p>
    <a href="{{ctaHref}}" class="inline-flex items-center justify-center rounded-brand bg-primary px-8 py-3 font-medium text-on-primary hover:opacity-90 transition-opacity">{{ctaLabel}}</a>
  </div>
</section>`,
};

// --- FEATURES ---

const featuresGrid: StarterBlock = {
  slug: "features-grid",
  blockJson: {
    standard: "1.0",
    name: "Features Grid",
    slot: "features",
    runtime: "html",
    description: "3-column feature grid with icons, titles, and descriptions.",
    tags: ["grid", "icons"],
    fields: [
      { key: "headline", label: "Section headline", type: "text", default: "Everything you need" },
      { key: "subtext", label: "Section subtext", type: "textarea", default: "All the tools to build, launch, and grow." },
      {
        key: "features",
        label: "Features",
        type: "list",
        max: 9,
        item: [
          { key: "title", label: "Title", type: "text" },
          { key: "description", label: "Description", type: "textarea" },
        ],
        default: [
          { title: "Lightning fast", description: "Optimized for speed at every layer." },
          { title: "Secure by default", description: "Enterprise-grade security built in." },
          { title: "Scalable", description: "Grows with your team and product." },
          { title: "Open source", description: "Built on proven open-source tools." },
          { title: "Great DX", description: "Developers love using our platform." },
          { title: "24/7 support", description: "We&apos;re always here when you need us." },
        ],
      },
    ],
  },
  html: `<section data-block="features" class="bg-surface-alt py-20 px-4">
  <div class="mx-auto max-w-6xl">
    <div class="text-center mb-14">
      <h2 class="text-3xl font-heading font-bold text-ink mb-3">{{headline}}</h2>
      <p class="text-muted max-w-xl mx-auto">{{subtext}}</p>
    </div>
    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {{#features}}
      <div class="rounded-brand bg-surface border border-line p-6">
        <div class="w-10 h-10 rounded-brand bg-primary/10 flex items-center justify-center mb-4">
          <svg class="w-5 h-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
        </div>
        <h3 class="font-heading font-semibold text-ink mb-2">{{title}}</h3>
        <p class="text-muted text-sm">{{description}}</p>
      </div>
      {{/features}}
    </div>
  </div>
</section>`,
};

const featuresAlternating: StarterBlock = {
  slug: "features-alternating",
  blockJson: {
    standard: "1.0",
    name: "Alternating Features",
    slot: "features",
    runtime: "html",
    description: "Two-column alternating feature rows.",
    tags: ["alternating", "image"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Built for teams like yours" },
      {
        key: "items",
        label: "Feature items",
        type: "list",
        max: 4,
        item: [
          { key: "title", label: "Title", type: "text" },
          { key: "description", label: "Description", type: "textarea" },
        ],
        default: [
          { title: "Collaborate in real-time", description: "Work together seamlessly with live updates and shared workspaces." },
          { title: "Powerful analytics", description: "Get deep insights into usage patterns and performance." },
        ],
      },
    ],
  },
  html: `<section data-block="features" class="bg-surface py-20 px-4">
  <div class="mx-auto max-w-5xl">
    <h2 class="text-3xl font-heading font-bold text-ink text-center mb-16">{{headline}}</h2>
    <div class="space-y-16">
      {{#items}}
      <div class="flex flex-col md:flex-row gap-8 items-center">
        <div class="flex-1 bg-surface-alt rounded-brand h-64"></div>
        <div class="flex-1">
          <h3 class="text-2xl font-heading font-semibold text-ink mb-4">{{title}}</h3>
          <p class="text-muted leading-relaxed">{{description}}</p>
        </div>
      </div>
      {{/items}}
    </div>
  </div>
</section>`,
};

// --- PRICING ---

const pricingCards: StarterBlock = {
  slug: "pricing-cards",
  blockJson: {
    standard: "1.0",
    name: "Pricing Cards",
    slot: "pricing",
    runtime: "html",
    description: "Three-tier pricing cards with highlighted middle plan.",
    tags: ["cards", "tiers"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Simple, transparent pricing" },
      { key: "subtext", label: "Subtext", type: "text", default: "No hidden fees. Cancel anytime." },
      { key: "starterPrice", label: "Starter price", type: "text", default: "$0" },
      { key: "proPrice", label: "Pro price", type: "text", default: "$29" },
      { key: "enterprisePrice", label: "Enterprise price", type: "text", default: "Custom" },
      { key: "ctaLabel", label: "CTA text", type: "text", default: "Get started" },
      { key: "ctaHref", label: "CTA URL", type: "url", default: "#" },
    ],
  },
  html: `<section data-block="pricing" class="bg-surface-alt py-20 px-4">
  <div class="mx-auto max-w-5xl">
    <div class="text-center mb-12">
      <h2 class="text-3xl font-heading font-bold text-ink mb-3">{{headline}}</h2>
      <p class="text-muted">{{subtext}}</p>
    </div>
    <div class="grid md:grid-cols-3 gap-6">
      <div class="rounded-brand bg-surface border border-line p-7">
        <p class="font-heading font-semibold text-ink mb-1">Starter</p>
        <p class="text-4xl font-heading font-bold text-ink my-4">{{starterPrice}}<span class="text-base text-muted font-normal">/mo</span></p>
        <ul class="space-y-2 text-sm text-muted mb-7">
          <li>Up to 3 projects</li><li>5 GB storage</li><li>Community support</li>
        </ul>
        <a href="{{ctaHref}}" class="block text-center rounded-brand border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-surface-alt transition-colors">{{ctaLabel}}</a>
      </div>
      <div class="rounded-brand bg-primary p-7 shadow-lg">
        <p class="font-heading font-semibold text-on-primary mb-1">Pro</p>
        <p class="text-4xl font-heading font-bold text-on-primary my-4">{{proPrice}}<span class="text-base font-normal opacity-70">/mo</span></p>
        <ul class="space-y-2 text-sm text-on-primary/80 mb-7">
          <li>Unlimited projects</li><li>50 GB storage</li><li>Priority support</li>
        </ul>
        <a href="{{ctaHref}}" class="block text-center rounded-brand bg-on-primary px-4 py-2 text-sm font-medium text-primary hover:opacity-90 transition-opacity">{{ctaLabel}}</a>
      </div>
      <div class="rounded-brand bg-surface border border-line p-7">
        <p class="font-heading font-semibold text-ink mb-1">Enterprise</p>
        <p class="text-4xl font-heading font-bold text-ink my-4">{{enterprisePrice}}</p>
        <ul class="space-y-2 text-sm text-muted mb-7">
          <li>Custom volume</li><li>Unlimited storage</li><li>Dedicated support</li>
        </ul>
        <a href="{{ctaHref}}" class="block text-center rounded-brand border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-surface-alt transition-colors">Contact us</a>
      </div>
    </div>
  </div>
</section>`,
};

// --- TESTIMONIALS ---

const testimonialsGrid: StarterBlock = {
  slug: "testimonials-grid",
  blockJson: {
    standard: "1.0",
    name: "Testimonials Grid",
    slot: "testimonials",
    runtime: "html",
    description: "Grid of testimonial cards.",
    tags: ["grid", "social proof"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Loved by developers" },
      {
        key: "testimonials",
        label: "Testimonials",
        type: "list",
        max: 6,
        item: [
          { key: "quote", label: "Quote", type: "textarea" },
          { key: "name", label: "Name", type: "text" },
          { key: "role", label: "Role", type: "text" },
        ],
        default: [
          { quote: "This tool completely changed how our team works. We&apos;re shipping 2x faster.", name: "Alex Rivera", role: "CTO at Startup Co" },
          { quote: "The best developer experience I&apos;ve ever had. Highly recommend.", name: "Sam Chen", role: "Senior Engineer" },
          { quote: "Switched from a legacy solution and never looked back. Worth every penny.", name: "Jordan Lee", role: "Founder" },
        ],
      },
    ],
  },
  html: `<section data-block="testimonials" class="bg-surface py-20 px-4">
  <div class="mx-auto max-w-6xl">
    <h2 class="text-3xl font-heading font-bold text-ink text-center mb-12">{{headline}}</h2>
    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {{#testimonials}}
      <div class="rounded-brand bg-surface-alt border border-line p-6 flex flex-col gap-4">
        <p class="text-ink leading-relaxed">&ldquo;{{quote}}&rdquo;</p>
        <div class="mt-auto">
          <p class="font-semibold text-sm text-ink">{{name}}</p>
          <p class="text-xs text-muted">{{role}}</p>
        </div>
      </div>
      {{/testimonials}}
    </div>
  </div>
</section>`,
};

const testimonialsMarquee: StarterBlock = {
  slug: "testimonials-marquee",
  blockJson: {
    standard: "1.0",
    name: "Testimonials Marquee",
    slot: "testimonials",
    runtime: "html",
    description: "Auto-scrolling testimonial marquee.",
    tags: ["marquee", "animation"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "What people are saying" },
      {
        key: "items",
        label: "Testimonials",
        type: "list",
        max: 8,
        item: [
          { key: "quote", label: "Quote", type: "text" },
          { key: "name", label: "Name", type: "text" },
        ],
        default: [
          { quote: "Absolutely love it!", name: "Taylor M." },
          { quote: "Best tool in my stack.", name: "Chris P." },
          { quote: "Incredibly fast setup.", name: "Morgan K." },
          { quote: "My team&apos;s favourite product.", name: "Riley B." },
        ],
      },
    ],
  },
  html: `<section data-block="testimonials" class="bg-surface-alt py-16 px-0 overflow-hidden">
  <h2 class="text-2xl font-heading font-bold text-ink text-center mb-10 px-4">{{headline}}</h2>
  <div class="flex gap-4 animate-[marquee_20s_linear_infinite] w-max">
    {{#items}}
    <div class="rounded-brand bg-surface border border-line px-6 py-4 min-w-56">
      <p class="text-sm text-ink mb-2">&ldquo;{{quote}}&rdquo;</p>
      <p class="text-xs font-semibold text-muted">{{name}}</p>
    </div>
    {{/items}}
    {{#items}}
    <div class="rounded-brand bg-surface border border-line px-6 py-4 min-w-56">
      <p class="text-sm text-ink mb-2">&ldquo;{{quote}}&rdquo;</p>
      <p class="text-xs font-semibold text-muted">{{name}}</p>
    </div>
    {{/items}}
  </div>
  <style type="text/tailwindcss">
    @keyframes marquee { from { transform: translateX(0) } to { transform: translateX(-50%) } }
  </style>
</section>`,
};

// --- CTA ---

const ctaSimple: StarterBlock = {
  slug: "cta-simple",
  blockJson: {
    standard: "1.0",
    name: "Simple CTA",
    slot: "cta",
    runtime: "html",
    description: "Centered call-to-action with headline and button.",
    tags: ["centered", "simple"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Ready to get started?" },
      { key: "subtext", label: "Subtext", type: "text", default: "Join thousands of developers building with us." },
      { key: "ctaLabel", label: "CTA text", type: "text", default: "Start for free" },
      { key: "ctaHref", label: "CTA URL", type: "url", default: "#" },
    ],
  },
  html: `<section data-block="cta" class="bg-primary py-20 px-4 text-center">
  <div class="mx-auto max-w-2xl">
    <h2 class="text-3xl font-heading font-bold text-on-primary mb-4">{{headline}}</h2>
    <p class="text-on-primary/80 mb-8">{{subtext}}</p>
    <a href="{{ctaHref}}" class="inline-flex items-center justify-center rounded-brand bg-on-primary px-8 py-3 font-medium text-primary hover:opacity-90 transition-opacity">{{ctaLabel}}</a>
  </div>
</section>`,
};

const ctaBanner: StarterBlock = {
  slug: "cta-banner",
  blockJson: {
    standard: "1.0",
    name: "CTA Banner",
    slot: "cta",
    runtime: "html",
    description: "Side-by-side CTA banner with headline and two buttons.",
    tags: ["banner", "two-cta"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Take the next step" },
      { key: "subtext", label: "Subtext", type: "text", default: "No credit card required." },
      { key: "primaryLabel", label: "Primary CTA", type: "text", default: "Get started" },
      { key: "primaryHref", label: "Primary URL", type: "url", default: "#" },
      { key: "secondaryLabel", label: "Secondary CTA", type: "text", default: "Talk to sales" },
      { key: "secondaryHref", label: "Secondary URL", type: "url", default: "#" },
    ],
  },
  html: `<section data-block="cta" class="bg-surface-alt border-t border-line py-16 px-4">
  <div class="mx-auto max-w-5xl flex flex-col md:flex-row items-center justify-between gap-6">
    <div>
      <h2 class="text-2xl font-heading font-bold text-ink mb-1">{{headline}}</h2>
      <p class="text-muted">{{subtext}}</p>
    </div>
    <div class="flex gap-3 shrink-0">
      <a href="{{primaryHref}}" class="inline-flex items-center justify-center rounded-brand bg-primary px-6 py-2.5 font-medium text-on-primary hover:opacity-90 transition-opacity">{{primaryLabel}}</a>
      <a href="{{secondaryHref}}" class="inline-flex items-center justify-center rounded-brand border border-line px-6 py-2.5 font-medium text-ink hover:bg-surface transition-colors">{{secondaryLabel}}</a>
    </div>
  </div>
</section>`,
};

const ctaNewsletter: StarterBlock = {
  slug: "cta-newsletter",
  blockJson: {
    standard: "1.0",
    name: "Newsletter CTA",
    slot: "cta",
    runtime: "html",
    description: "Email newsletter signup section.",
    tags: ["newsletter", "email"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Stay in the loop" },
      { key: "subtext", label: "Subtext", type: "text", default: "Get weekly tips and updates." },
      { key: "placeholder", label: "Input placeholder", type: "text", default: "Enter your email" },
      { key: "buttonLabel", label: "Button text", type: "text", default: "Subscribe" },
    ],
  },
  html: `<section data-block="cta" class="bg-surface py-20 px-4 text-center">
  <div class="mx-auto max-w-md">
    <h2 class="text-2xl font-heading font-bold text-ink mb-2">{{headline}}</h2>
    <p class="text-muted mb-6">{{subtext}}</p>
    <div class="flex gap-2">
      <input type="email" placeholder="{{placeholder}}" class="flex-1 rounded-brand border border-line px-4 py-2.5 text-sm text-ink bg-surface-alt focus:outline-none focus:ring-2 focus:ring-primary/30">
      <button class="rounded-brand bg-primary px-5 py-2.5 font-medium text-on-primary hover:opacity-90 transition-opacity">{{buttonLabel}}</button>
    </div>
  </div>
</section>`,
};

// --- FOOTERS ---

const footerSimple: StarterBlock = {
  slug: "footer-simple",
  blockJson: {
    standard: "1.0",
    name: "Simple Footer",
    slot: "footer",
    runtime: "html",
    description: "Minimal footer with copyright and links.",
    tags: ["minimal", "simple"],
    fields: [
      { key: "logoText", label: "Logo text", type: "text", default: "Acme" },
      { key: "copyright", label: "Copyright text", type: "text", default: "© 2025 Acme Inc." },
      {
        key: "links",
        label: "Links",
        type: "list",
        max: 6,
        item: [
          { key: "label", label: "Label", type: "text" },
          { key: "href", label: "URL", type: "url" },
        ],
        default: [
          { label: "Privacy", href: "#" },
          { label: "Terms", href: "#" },
          { label: "Contact", href: "#" },
        ],
      },
    ],
  },
  html: `<footer data-block="footer" class="bg-surface border-t border-line py-8 px-4">
  <div class="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-4">
    <span class="font-heading font-bold text-ink">{{logoText}}</span>
    <nav class="flex flex-wrap gap-4">
      {{#links}}<a href="{{href}}" class="text-sm text-muted hover:text-ink transition-colors">{{label}}</a>{{/links}}
    </nav>
    <span class="text-sm text-muted">{{copyright}}</span>
  </div>
</footer>`,
};

const footerMultiCol: StarterBlock = {
  slug: "footer-multi-col",
  blockJson: {
    standard: "1.0",
    name: "Multi-column Footer",
    slot: "footer",
    runtime: "html",
    description: "Four-column footer with logo, links, and social.",
    tags: ["multi-column", "links"],
    fields: [
      { key: "logoText", label: "Brand name", type: "text", default: "Acme" },
      { key: "tagline", label: "Tagline", type: "text", default: "Build better products." },
      { key: "copyright", label: "Copyright", type: "text", default: "© 2025 Acme Inc. All rights reserved." },
    ],
  },
  html: `<footer data-block="footer" class="bg-ink text-on-primary py-14 px-4">
  <div class="mx-auto max-w-6xl grid sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-10 border-b border-on-primary/10">
    <div class="lg:col-span-1">
      <span class="font-heading font-bold text-xl">{{logoText}}</span>
      <p class="text-on-primary/60 text-sm mt-2">{{tagline}}</p>
    </div>
    <div>
      <p class="font-semibold mb-4 text-sm">Product</p>
      <ul class="space-y-2 text-sm text-on-primary/60">
        <li><a href="#" class="hover:text-on-primary transition-colors">Features</a></li>
        <li><a href="#" class="hover:text-on-primary transition-colors">Pricing</a></li>
        <li><a href="#" class="hover:text-on-primary transition-colors">Changelog</a></li>
      </ul>
    </div>
    <div>
      <p class="font-semibold mb-4 text-sm">Company</p>
      <ul class="space-y-2 text-sm text-on-primary/60">
        <li><a href="#" class="hover:text-on-primary transition-colors">About</a></li>
        <li><a href="#" class="hover:text-on-primary transition-colors">Blog</a></li>
        <li><a href="#" class="hover:text-on-primary transition-colors">Careers</a></li>
      </ul>
    </div>
    <div>
      <p class="font-semibold mb-4 text-sm">Legal</p>
      <ul class="space-y-2 text-sm text-on-primary/60">
        <li><a href="#" class="hover:text-on-primary transition-colors">Privacy</a></li>
        <li><a href="#" class="hover:text-on-primary transition-colors">Terms</a></li>
      </ul>
    </div>
  </div>
  <div class="mx-auto max-w-6xl pt-6 text-sm text-on-primary/40">{{copyright}}</div>
</footer>`,
};

// --- ADDITIONAL BLOCKS ---

const heroVideoBackground: StarterBlock = {
  slug: "hero-video-bg",
  blockJson: {
    standard: "1.0",
    name: "Hero with Video Background",
    slot: "hero",
    runtime: "html",
    description: "Full-width hero with a looping video background.",
    tags: ["video", "fullscreen"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Experience the future" },
      { key: "subtext", label: "Subtext", type: "text", default: "Built for the next generation of creators." },
      { key: "ctaLabel", label: "CTA text", type: "text", default: "Explore now" },
      { key: "ctaHref", label: "CTA URL", type: "url", default: "#" },
    ],
  },
  html: `<section data-block="hero" class="relative overflow-hidden bg-ink py-32 px-4 text-center">
  <div class="absolute inset-0 bg-gradient-to-br from-primary/30 to-ink/80"></div>
  <div class="relative z-10 mx-auto max-w-3xl">
    <h1 class="text-5xl font-heading font-bold text-on-primary leading-tight mb-6">{{headline}}</h1>
    <p class="text-on-primary/70 text-lg mb-10">{{subtext}}</p>
    <a href="{{ctaHref}}" class="inline-flex items-center justify-center rounded-brand bg-primary px-8 py-3 font-medium text-on-primary hover:opacity-90 transition-opacity">{{ctaLabel}}</a>
  </div>
</section>`,
};

const featuresIconList: StarterBlock = {
  slug: "features-icon-list",
  blockJson: {
    standard: "1.0",
    name: "Feature Icon List",
    slot: "features",
    runtime: "html",
    description: "Vertical list of features with checkmark icons.",
    tags: ["list", "checkmarks"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Why choose us?" },
      {
        key: "items",
        label: "Items",
        type: "list",
        max: 10,
        item: [
          { key: "text", label: "Feature text", type: "text" },
        ],
        default: [
          { text: "No credit card required to start" },
          { text: "Cancel anytime, no questions asked" },
          { text: "GDPR compliant and secure" },
          { text: "24/7 customer support" },
          { text: "Free migration assistance" },
        ],
      },
    ],
  },
  html: `<section data-block="features" class="bg-surface py-16 px-4">
  <div class="mx-auto max-w-2xl">
    <h2 class="text-3xl font-heading font-bold text-ink text-center mb-10">{{headline}}</h2>
    <ul class="space-y-4">
      {{#items}}
      <li class="flex items-center gap-3">
        <span class="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center">
          <svg class="w-3.5 h-3.5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
        </span>
        <span class="text-ink">{{text}}</span>
      </li>
      {{/items}}
    </ul>
  </div>
</section>`,
};

const featuresStats: StarterBlock = {
  slug: "features-stats",
  blockJson: {
    standard: "1.0",
    name: "Stats Section",
    slot: "features",
    runtime: "html",
    description: "Big number stats with labels.",
    tags: ["stats", "numbers"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Trusted by thousands" },
      {
        key: "stats",
        label: "Stats",
        type: "list",
        max: 4,
        item: [
          { key: "value", label: "Value", type: "text" },
          { key: "label", label: "Label", type: "text" },
        ],
        default: [
          { value: "10K+", label: "Active users" },
          { value: "99.9%", label: "Uptime" },
          { value: "50M+", label: "Requests served" },
          { value: "150+", label: "Countries" },
        ],
      },
    ],
  },
  html: `<section data-block="features" class="bg-primary py-16 px-4">
  <div class="mx-auto max-w-5xl text-center">
    <h2 class="text-2xl font-heading font-bold text-on-primary mb-10">{{headline}}</h2>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-8">
      {{#stats}}
      <div>
        <p class="text-4xl font-heading font-bold text-on-primary">{{value}}</p>
        <p class="text-on-primary/70 text-sm mt-1">{{label}}</p>
      </div>
      {{/stats}}
    </div>
  </div>
</section>`,
};

const faqAccordion: StarterBlock = {
  slug: "features-faq",
  blockJson: {
    standard: "1.0",
    name: "FAQ Accordion",
    slot: "features",
    runtime: "html",
    description: "Collapsible FAQ using native details/summary.",
    tags: ["faq", "accordion"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Frequently asked questions" },
      {
        key: "items",
        label: "FAQ items",
        type: "list",
        max: 10,
        item: [
          { key: "question", label: "Question", type: "text" },
          { key: "answer", label: "Answer", type: "textarea" },
        ],
        default: [
          { question: "How do I get started?", answer: "Sign up for a free account and follow our quick-start guide." },
          { question: "Is there a free plan?", answer: "Yes, our free plan includes all core features with generous limits." },
          { question: "Can I cancel anytime?", answer: "Yes, cancel from your account settings with no penalties." },
        ],
      },
    ],
  },
  html: `<section data-block="features" class="bg-surface-alt py-20 px-4">
  <div class="mx-auto max-w-2xl">
    <h2 class="text-3xl font-heading font-bold text-ink text-center mb-10">{{headline}}</h2>
    <div class="space-y-2">
      {{#items}}
      <details class="rounded-brand border border-line bg-surface group">
        <summary class="flex cursor-pointer items-center justify-between px-5 py-4 font-medium text-ink list-none">
          {{question}}
          <svg class="h-4 w-4 text-muted transition-transform group-open:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
        </summary>
        <div class="px-5 pb-4 text-muted">{{answer}}</div>
      </details>
      {{/items}}
    </div>
  </div>
</section>`,
};

const logoCloud: StarterBlock = {
  slug: "features-logo-cloud",
  blockJson: {
    standard: "1.0",
    name: "Logo Cloud",
    slot: "features",
    runtime: "html",
    description: "Trusted-by logo strip.",
    tags: ["logos", "social proof"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Trusted by industry leaders" },
      {
        key: "logos",
        label: "Logos",
        type: "list",
        max: 8,
        item: [
          { key: "name", label: "Company name", type: "text" },
        ],
        default: [
          { name: "Acme Corp" }, { name: "Globex" }, { name: "Initech" },
          { name: "Umbrella" }, { name: "Dunder Mifflin" }, { name: "Vandelay" },
        ],
      },
    ],
  },
  html: `<section data-block="features" class="bg-surface-alt py-12 px-4">
  <p class="text-center text-sm font-medium text-muted mb-8">{{headline}}</p>
  <div class="flex flex-wrap justify-center gap-6">
    {{#logos}}
    <span class="rounded-brand border border-line bg-surface px-6 py-3 text-sm font-semibold text-muted">{{name}}</span>
    {{/logos}}
  </div>
</section>`,
};

const heroAnnouncementBar: StarterBlock = {
  slug: "hero-announcement",
  blockJson: {
    standard: "1.0",
    name: "Announcement + Hero",
    slot: "hero",
    runtime: "html",
    description: "Hero with top announcement banner.",
    tags: ["announcement", "banner"],
    fields: [
      { key: "announcement", label: "Announcement text", type: "text", default: "🎉 We just raised $10M Series A!" },
      { key: "announcementHref", label: "Announcement link", type: "url", default: "#" },
      { key: "headline", label: "Headline", type: "text", default: "The developer platform" },
      { key: "subtext", label: "Subtext", type: "textarea", default: "One platform. Infinite possibilities." },
      { key: "ctaLabel", label: "CTA text", type: "text", default: "Start building" },
      { key: "ctaHref", label: "CTA URL", type: "url", default: "#" },
    ],
  },
  html: `<section data-block="hero" class="bg-surface py-24 px-4 text-center">
  <a href="{{announcementHref}}" class="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 transition-colors mb-8">
    {{announcement}} <span>&rarr;</span>
  </a>
  <h1 class="text-5xl font-heading font-bold text-ink leading-tight mb-5 max-w-2xl mx-auto">{{headline}}</h1>
  <p class="text-muted text-lg mb-10 max-w-lg mx-auto">{{subtext}}</p>
  <a href="{{ctaHref}}" class="inline-flex items-center justify-center rounded-brand bg-primary px-8 py-3 font-medium text-on-primary hover:opacity-90 transition-opacity">{{ctaLabel}}</a>
</section>`,
};

const pricingToggle: StarterBlock = {
  slug: "pricing-toggle",
  blockJson: {
    standard: "1.0",
    name: "Pricing with Toggle",
    slot: "pricing",
    runtime: "html",
    description: "Monthly/annual pricing toggle with two tiers.",
    tags: ["toggle", "billing"],
    fields: [
      { key: "headline", label: "Headline", type: "text", default: "Pricing that scales with you" },
      { key: "monthlyPrice", label: "Monthly price", type: "text", default: "$29" },
      { key: "annualPrice", label: "Annual price", type: "text", default: "$19" },
      { key: "ctaLabel", label: "CTA text", type: "text", default: "Get started" },
      { key: "ctaHref", label: "CTA URL", type: "url", default: "#" },
    ],
  },
  html: `<section data-block="pricing" class="bg-surface py-20 px-4 text-center">
  <div class="mx-auto max-w-3xl">
    <h2 class="text-3xl font-heading font-bold text-ink mb-10">{{headline}}</h2>
    <div class="grid md:grid-cols-2 gap-6">
      <div class="rounded-brand border border-line p-8 text-left">
        <p class="font-semibold text-ink mb-1">Monthly</p>
        <p class="text-4xl font-heading font-bold text-ink my-4">{{monthlyPrice}}<span class="text-base text-muted font-normal">/mo</span></p>
        <ul class="space-y-2 text-sm text-muted mb-6"><li>All features</li><li>Up to 10 users</li><li>Email support</li></ul>
        <a href="{{ctaHref}}" class="block text-center rounded-brand border border-line px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-alt transition-colors">{{ctaLabel}}</a>
      </div>
      <div class="rounded-brand border-2 border-primary bg-primary/5 p-8 text-left relative">
        <span class="absolute top-4 right-4 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-on-primary">Save 35%</span>
        <p class="font-semibold text-ink mb-1">Annual</p>
        <p class="text-4xl font-heading font-bold text-ink my-4">{{annualPrice}}<span class="text-base text-muted font-normal">/mo</span></p>
        <ul class="space-y-2 text-sm text-muted mb-6"><li>All features</li><li>Unlimited users</li><li>Priority support</li></ul>
        <a href="{{ctaHref}}" class="block text-center rounded-brand bg-primary px-4 py-2.5 text-sm font-medium text-on-primary hover:opacity-90 transition-opacity">{{ctaLabel}}</a>
      </div>
    </div>
  </div>
</section>`,
};

const heroTypewriter: StarterBlock = {
  slug: "hero-typewriter",
  blockJson: {
    standard: "1.0",
    name: "Typewriter Hero",
    slot: "hero",
    runtime: "html",
    description: "Hero with animated rotating words.",
    tags: ["animation", "typewriter"],
    fields: [
      { key: "prefix", label: "Text before word", type: "text", default: "Build" },
      { key: "word1", label: "Word 1", type: "text", default: "faster" },
      { key: "word2", label: "Word 2", type: "text", default: "smarter" },
      { key: "word3", label: "Word 3", type: "text", default: "better" },
      { key: "subtext", label: "Subtext", type: "text", default: "The modern platform for modern teams." },
      { key: "ctaLabel", label: "CTA text", type: "text", default: "Start free" },
      { key: "ctaHref", label: "CTA URL", type: "url", default: "#" },
    ],
  },
  html: `<section data-block="hero" class="bg-surface py-24 px-4 text-center">
  <div class="mx-auto max-w-3xl">
    <h1 class="text-5xl font-heading font-bold text-ink leading-tight mb-6">
      {{prefix}} <span id="rotating-word" class="text-primary">{{word1}}</span>
    </h1>
    <p class="text-muted text-lg mb-10">{{subtext}}</p>
    <a href="{{ctaHref}}" class="inline-flex items-center justify-center rounded-brand bg-primary px-8 py-3 font-medium text-on-primary hover:opacity-90 transition-opacity">{{ctaLabel}}</a>
  </div>
  <script>
  (function(){
    var root = document.currentScript.closest('[data-block]');
    var el = root.querySelector('#rotating-word');
    if(!el) return;
    var words = ['{{word1}}','{{word2}}','{{word3}}'];
    var i = 0;
    setInterval(function(){
      i = (i+1) % words.length;
      el.style.opacity = '0';
      setTimeout(function(){ el.textContent = words[i]; el.style.opacity = '1'; }, 200);
    }, 2000);
    el.style.transition = 'opacity 0.2s';
  })();
  </script>
</section>`,
};

export const STARTER_BLOCKS: StarterBlock[] = [
  headerGlass,
  headerMinimal,
  heroCentered,
  heroSplit,
  heroDark,
  heroVideoBackground,
  heroAnnouncementBar,
  heroTypewriter,
  featuresGrid,
  featuresAlternating,
  featuresIconList,
  featuresStats,
  faqAccordion,
  logoCloud,
  pricingCards,
  pricingToggle,
  testimonialsGrid,
  testimonialsMarquee,
  ctaSimple,
  ctaBanner,
  ctaNewsletter,
  footerSimple,
  footerMultiCol,
];
