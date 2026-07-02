/**
 * Backfill Continuous Learning records from completed pipeline projects.
 * Usage: node node_modules/tsx/dist/cli.mjs scripts/continuous-learning-backfill.ts [--limit=50]
 */
import { backfillLearningRecord } from "../src/services/generation-v2/continuous-learning";
import prisma from "../src/lib/prisma";

async function main() {
  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Number(limitArg.split("=")[1]) : 50;

  const projects = await prisma.generationV2Project.findMany({
    where: { status: "done" },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: { id: true, topic: true },
  });

  console.log(`Backfilling ${projects.length} projects…`);
  let ok = 0;
  for (const p of projects) {
    try {
      const record = await backfillLearningRecord(p.id);
      console.log(`OK ${p.id.slice(0, 8)}… ${p.topic.slice(0, 40)} score=${record.compositeScore}`);
      ok += 1;
    } catch (e) {
      console.warn(`SKIP ${p.id}: ${e instanceof Error ? e.message : e}`);
    }
  }
  console.log(`Done: ${ok}/${projects.length}`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
