import { z } from "zod";
import type { BlockJson, BlockField } from "@/types/database";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const blockFieldSchema: z.ZodType<BlockField, any, any> = z.discriminatedUnion("type", [
  z.object({
    key: z.string().min(1),
    label: z.string().min(1),
    type: z.enum(["text", "textarea", "url", "color"]),
    default: z.string().optional(),
  }),
  z.object({
    key: z.string().min(1),
    label: z.string().min(1),
    type: z.literal("image"),
    default: z.object({ src: z.string(), alt: z.string() }).optional(),
  }),
  z.object({
    key: z.string().min(1),
    label: z.string().min(1),
    type: z.literal("boolean"),
    default: z.boolean().optional(),
  }),
  z.object({
    key: z.string().min(1),
    label: z.string().min(1),
    type: z.literal("select"),
    options: z.array(z.object({ value: z.string(), label: z.string() })).min(1),
    default: z.string().optional(),
  }),
  z.object({
    key: z.string().min(1),
    label: z.string().min(1),
    type: z.literal("list"),
    item: z.array(
      z.object({
        key: z.string().min(1),
        label: z.string().min(1),
        type: z.enum(["text", "textarea", "url", "color", "select"]),
      }),
    ),
    max: z.number().int().positive().optional(),
    default: z.array(z.record(z.string(), z.string())).optional(),
  }),
]);

export const blockJsonSchema = z.object({
  standard: z.string().min(1),
  name: z.string().min(1).max(80),
  slot: z.enum([
    "header", "hero", "features", "pricing", "testimonials",
    "cta", "footer", "other",
  ]),
  runtime: z.literal("html"),
  description: z.string().max(300),
  tags: z.array(z.string()),
  fields: z.array(blockFieldSchema),
});

export interface BlockValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateBlockJson(raw: unknown): BlockValidationResult {
  const result = blockJsonSchema.safeParse(raw);
  if (!result.success) {
    return {
      valid: false,
      errors: result.error.issues.map((i) => `block.json: ${i.path.join(".")} — ${i.message}`),
      warnings: [],
    };
  }
  return { valid: true, errors: [], warnings: [] };
}

const FORBIDDEN_TRIPLE_MUSTACHE = /{{{/;
const FORBIDDEN_JS_PATTERNS = [
  { pattern: /\beval\s*\(/, message: "eval() is not allowed" },
  { pattern: /new\s+Function\s*\(/, message: "new Function() is not allowed" },
  { pattern: /document\.cookie/, message: "document.cookie access is not allowed" },
  { pattern: /localStorage/, message: "localStorage access is not allowed" },
  { pattern: /sessionStorage/, message: "sessionStorage access is not allowed" },
  { pattern: /\bfetch\s*\(/, message: "fetch() is not allowed in blocks" },
  { pattern: /XMLHttpRequest/, message: "XMLHttpRequest is not allowed" },
  { pattern: /WebSocket/, message: "WebSocket is not allowed" },
  { pattern: /javascript\s*:/i, message: 'javascript: URLs are not allowed' },
];
const FORBIDDEN_HTML_PATTERNS = [
  { pattern: /<iframe/i, message: "<iframe> is not allowed" },
  { pattern: /<script\s+src=/i, message: "external <script src> is not allowed" },
  { pattern: /\son\w+\s*=/i, message: "inline event handlers (onclick=, etc.) are not allowed" },
];

export function validateBlockHtml(
  html: string,
  blockJson?: BlockJson,
): BlockValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Rule 7: Forbidden patterns
  for (const { pattern, message } of FORBIDDEN_HTML_PATTERNS) {
    if (pattern.test(html)) errors.push(message);
  }
  for (const { pattern, message } of FORBIDDEN_JS_PATTERNS) {
    if (pattern.test(html)) errors.push(message);
  }
  if (FORBIDDEN_TRIPLE_MUSTACHE.test(html)) {
    errors.push("Triple-brace {{{ }}} Mustache is not allowed (XSS risk)");
  }

  // Rule 2: One root element with data-block attribute
  const dataBlockMatches = html.match(/data-block=/g);
  if (!dataBlockMatches) {
    errors.push('Missing required data-block="<slot>" attribute on root element');
  } else if (dataBlockMatches.length > 1) {
    errors.push("Only one element should have data-block attribute (the root)");
  }

  // Rule 5: Check that declared fields are used as mustache placeholders
  if (blockJson) {
    for (const field of blockJson.fields) {
      if (field.type === "list") {
        if (!html.includes(`{{#${field.key}}}`)) {
          warnings.push(`Field "${field.key}" (list) has no {{#${field.key}}} section in HTML`);
        }
      } else {
        if (!html.includes(`{{${field.key}}}`)) {
          warnings.push(`Field "${field.key}" is declared in block.json but not used in HTML`);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateBlock(
  htmlContent: string,
  blockJsonContent: unknown,
): BlockValidationResult {
  const jsonResult = validateBlockJson(blockJsonContent);
  if (!jsonResult.valid) return jsonResult;

  const htmlResult = validateBlockHtml(htmlContent, blockJsonContent as BlockJson);
  return {
    valid: htmlResult.valid,
    errors: [...jsonResult.errors, ...htmlResult.errors],
    warnings: [...jsonResult.warnings, ...htmlResult.warnings],
  };
}
