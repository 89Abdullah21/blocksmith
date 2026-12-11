export const LIMITS = {
  MAX_FILE_SIZE_BYTES: 2 * 1024 * 1024, // 2 MB
  MAX_VERSION_SIZE_BYTES: 15 * 1024 * 1024, // 15 MB
  MAX_FILES_PER_VERSION: 200,
  MAX_TAGS: 10,
  MAX_TAG_LENGTH: 30,
  MAX_NAME_LENGTH: 120,
  MAX_DESCRIPTION_LENGTH: 500,
  MAX_CHANGELOG_LENGTH: 500,
};

export const ALLOWED_EXTENSIONS = new Set([
  ".html", ".css", ".js", ".jsx", ".ts", ".tsx",
  ".json", ".md", ".svg", ".png", ".jpg", ".jpeg",
  ".webp", ".gif", ".sql", ".txt", ".yml", ".yaml",
  ".env.example",
]);

export const TECHNOLOGIES = [
  "HTML", "CSS", "JavaScript", "TypeScript", "Tailwind",
  "React", "Next.js", "Vue", "SQL", "Node.js", "Python", "Other",
] as const;

export type Technology = (typeof TECHNOLOGIES)[number];

export const LICENSES = [
  { value: "MIT", label: "MIT" },
  { value: "Apache-2.0", label: "Apache 2.0" },
  { value: "CC-BY-4.0", label: "CC BY 4.0" },
  { value: "view-only", label: "All rights reserved — view only" },
] as const;

export const BLOCK_SLOTS = [
  "header", "hero", "features", "pricing", "testimonials", "cta", "footer", "other",
] as const;

export const DEFAULT_THEME = {
  primary: "#4f46e5",
  onPrimary: "#ffffff",
  surface: "#ffffff",
  surfaceAlt: "#f6f7f9",
  ink: "#0f172a",
  muted: "#64748b",
  line: "#e2e8f0",
  fontHeading: "Inter",
  fontBody: "Inter",
  radius: "12px",
  logoText: "My Site",
};

export const GOOGLE_FONTS = [
  "Inter", "Geist", "Roboto", "Open Sans", "Lato", "Montserrat",
  "Poppins", "Nunito", "Raleway", "Merriweather", "Playfair Display",
  "Source Code Pro", "JetBrains Mono", "Fira Code", "Space Grotesk",
] as const;
