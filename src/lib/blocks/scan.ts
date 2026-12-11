export interface ScanResult {
  safe: boolean;
  flags: string[];
}

const DANGEROUS_PATTERNS: Array<{ pattern: RegExp; flag: string }> = [
  { pattern: /\beval\s*\(/, flag: "eval() usage detected" },
  { pattern: /new\s+Function\s*\(/, flag: "new Function() usage detected" },
  { pattern: /document\.cookie/, flag: "document.cookie access detected" },
  { pattern: /localStorage/, flag: "localStorage access detected" },
  { pattern: /sessionStorage/, flag: "sessionStorage access detected" },
  { pattern: /\bfetch\s*\(/, flag: "fetch() network request detected" },
  { pattern: /new\s+XMLHttpRequest/, flag: "XMLHttpRequest detected" },
  { pattern: /new\s+WebSocket/, flag: "WebSocket detected" },
  { pattern: /<script\s+src=/i, flag: "External script src detected" },
  { pattern: /<iframe/i, flag: "<iframe> detected" },
  { pattern: /\son\w+\s*=\s*["']/i, flag: "Inline event handler detected" },
  { pattern: /javascript\s*:/i, flag: "javascript: URL detected" },
  // Crypto miner keywords
  { pattern: /coinhive|cryptonight|monero|wasm\.instantiate/i, flag: "Potential crypto miner keyword" },
];

const SECRET_PATTERNS: Array<{ pattern: RegExp; flag: string }> = [
  { pattern: /(?:api[_-]?key|apikey)\s*[:=]\s*["']?[a-zA-Z0-9_\-]{20,}/i, flag: "Possible API key" },
  { pattern: /(?:secret|token|password|passwd|pwd)\s*[:=]\s*["']?[a-zA-Z0-9_\-]{16,}/i, flag: "Possible secret/token" },
  { pattern: /sk-[a-zA-Z0-9]{40,}/, flag: "OpenAI-style secret key" },
  { pattern: /ghp_[a-zA-Z0-9]{36,}/, flag: "GitHub personal access token" },
  { pattern: /xoxb-[a-zA-Z0-9\-]{24,}/, flag: "Slack bot token" },
];

function isObfuscated(code: string): boolean {
  const lines = code.split("\n");
  // Very long single lines (>500 chars) are suspicious
  if (lines.some((l) => l.length > 500)) return true;
  // High density of escape sequences
  const hexEscapes = (code.match(/\\x[0-9a-f]{2}/gi) ?? []).length;
  const unicodeEscapes = (code.match(/\\u[0-9a-f]{4}/gi) ?? []).length;
  if (hexEscapes + unicodeEscapes > 20) return true;
  return false;
}

export function scanContent(content: string): ScanResult {
  const flags: string[] = [];

  for (const { pattern, flag } of DANGEROUS_PATTERNS) {
    if (pattern.test(content)) flags.push(flag);
  }

  for (const { pattern, flag } of SECRET_PATTERNS) {
    if (pattern.test(content)) flags.push(flag);
  }

  if (isObfuscated(content)) {
    flags.push("Possibly obfuscated code detected");
  }

  return { safe: flags.length === 0, flags };
}

export function scanFiles(files: Array<{ path: string; content: string }>): ScanResult {
  const allFlags: string[] = [];

  for (const file of files) {
    const ext = file.path.split(".").pop()?.toLowerCase() ?? "";
    if (!["html", "js", "ts", "jsx", "tsx", "css"].includes(ext)) continue;

    const result = scanContent(file.content);
    if (!result.safe) {
      allFlags.push(...result.flags.map((f) => `${file.path}: ${f}`));
    }
  }

  return { safe: allFlags.length === 0, flags: allFlags };
}
