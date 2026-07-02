import { sanitizeAllSections } from "./dist/services/generation/section-sanitize.js";
import { finalizeExports } from "./dist/services/generation/ap-pass.js";

const id = process.argv[2] ?? "593fa6a6-a3a1-4477-86ac-6cd422266cbc";
const n = await sanitizeAllSections(id);
console.log("sanitized", n);
await finalizeExports(id);
console.log("done", id);
