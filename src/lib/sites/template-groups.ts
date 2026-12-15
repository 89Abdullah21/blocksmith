export const TEMPLATE_GROUP_ORDER = [
  "header",
  "hero",
  "features",
  "pagination",
  "carousel",
  "pricing",
  "testimonials",
  "faq",
  "cta",
  "footer",
  "other",
  "snippet",
] as const;

export type TemplateGroup = (typeof TEMPLATE_GROUP_ORDER)[number];

export const TEMPLATE_GROUP_LABELS: Record<TemplateGroup, string> = {
  header: "Headers",
  hero: "Heroes",
  features: "Features",
  pagination: "Pagination",
  carousel: "Carousels",
  pricing: "Pricing",
  testimonials: "Testimonials",
  faq: "FAQ",
  cta: "Call to action",
  footer: "Footers",
  other: "Other blocks",
  snippet: "Snippets",
};

const CORE_SLOTS = new Set<TemplateGroup>([
  "header",
  "hero",
  "features",
  "pricing",
  "testimonials",
  "faq",
  "cta",
  "footer",
  "pagination",
  "carousel",
]);

const KEYWORD_GROUPS: Array<{ group: TemplateGroup; pattern: RegExp }> = [
  { group: "pagination", pattern: /\b(pagination|pager|paginate|page[- ]?numbers?)\b/i },
  { group: "carousel", pattern: /\b(carousel|slider|slideshow|swiper|gallery)\b/i },
  { group: "faq", pattern: /\b(faq|frequently asked|questions|accordion)\b/i },
  { group: "pricing", pattern: /\b(pricing|prices?|plans?|price table|compare plans)\b/i },
  { group: "testimonials", pattern: /\b(testimonials?|reviews?|quotes?)\b/i },
  { group: "features", pattern: /\b(features?|benefits?|services?)\b/i },
  { group: "header", pattern: /\b(header|navbar|nav bar|navigation|nav|menu)\b/i },
  { group: "hero", pattern: /\b(hero|banner|jumbotron|landing)\b/i },
  { group: "footer", pattern: /\b(footer)\b/i },
  { group: "cta", pattern: /\b(cta|call to action|subscribe|newsletter|contact)\b/i },
];

export interface GroupableTemplate {
  kind: "block" | "snippet";
  slot: string | null;
  name: string;
  description: string | null;
  tags: string[];
}

function inferGroupFromText(template: GroupableTemplate): TemplateGroup {
  const normalizedSlot = template.slot?.trim().toLowerCase();
  if (normalizedSlot && CORE_SLOTS.has(normalizedSlot as TemplateGroup)) {
    return normalizedSlot as TemplateGroup;
  }
  if (normalizedSlot === "snippet") return "snippet";
  if (
    normalizedSlot &&
    normalizedSlot !== "other" &&
    TEMPLATE_GROUP_ORDER.includes(normalizedSlot as TemplateGroup)
  ) {
    return normalizedSlot as TemplateGroup;
  }

  if (template.kind === "snippet" && !normalizedSlot) return "snippet";

  const haystack = [template.name, template.description ?? "", ...template.tags].join(" ");
  for (const { group, pattern } of KEYWORD_GROUPS) {
    if (pattern.test(haystack)) return group;
  }

  return "other";
}

/**
 * Resolve a template to the section group it should appear under in the
 * composer. Explicit block slots win; "other"/missing slots fall back to
 * keyword inference (e.g. pagination, carousel) so templates stay grouped.
 */
export function resolveTemplateGroup(template: GroupableTemplate): TemplateGroup {
  return inferGroupFromText(template);
}
