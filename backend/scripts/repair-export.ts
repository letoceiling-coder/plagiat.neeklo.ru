/**
 * Санитизация разделов (удаление JSON-утечек) и пересборка DOCX/preview.
 * npx tsx scripts/repair-export.ts <projectId>
 */
import { sanitizeAllSections } from "../src/services/generation/section-sanitize";
import { finalizeExports } from "../src/services/generation/ap-pass";

const projectId = process.argv[2];
if (!projectId) {
  console.error("Usage: tsx scripts/repair-export.ts <projectId>");
  process.exit(1);
}

(async () => {
  const updated = await sanitizeAllSections(projectId);
  console.log(`Sanitized sections: ${updated}`);
  await finalizeExports(projectId);
  console.log("Export done:", projectId);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
