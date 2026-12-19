import { existsSync } from "node:fs";
import path from "node:path";

// Must be the worker's first import: some modules (src/lib/env.ts) read
// process.env when they load. Locally this reads .env.local; in production the
// file is absent and the platform's environment variables are used. Variables
// already set in the environment always win over the file.
const envFile = path.resolve(process.cwd(), ".env.local");
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}
