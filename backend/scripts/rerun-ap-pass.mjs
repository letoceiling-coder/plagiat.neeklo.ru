/** Перезапуск AP-pass + экспорт для существующего проекта (без полной перегенерации). */
import { PrismaClient } from "@prisma/client";

const projectId = process.argv[2];
if (!projectId) {
  console.error("Usage: node rerun-ap-pass.mjs <projectId>");
  process.exit(1);
}

const prisma = new PrismaClient();

async function main() {
  const project = await prisma.generationProject.findUnique({ where: { id: projectId } });
  if (!project) throw new Error(`Project ${projectId} not found`);

  const { runApPass, finalizeExports } = await import("../dist/services/generation/ap-pass.js");

  await prisma.generationProject.update({
    where: { id: projectId },
    data: { status: "ap_check", progress: 88, errorText: null },
  });

  const score = await runApPass(projectId);
  await finalizeExports(projectId);

  const updated = await prisma.generationProject.findUnique({ where: { id: projectId } });
  console.log(JSON.stringify({ projectId, scoreAp: score, status: updated?.status, errorText: updated?.errorText }));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
