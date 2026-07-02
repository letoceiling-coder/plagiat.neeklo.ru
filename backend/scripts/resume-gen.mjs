/** Перезапуск full_generate для застрявшего проекта */
import { PrismaClient } from "@prisma/client";
import { Queue } from "bullmq";
import Redis from "ioredis";

const projectId = process.argv[2];
if (!projectId) {
  console.error("Usage: node resume-gen.mjs <projectId>");
  process.exit(1);
}

const prisma = new PrismaClient();
const redis = new Redis(process.env.REDIS_URL || "redis://redis:6379");

async function main() {
  const project = await prisma.generationProject.findUnique({ where: { id: projectId } });
  if (!project) throw new Error("Project not found");

  const jobId = `${projectId}_full_generate`;
  const queue = new Queue("vkr-generation", { connection: redis });
  const old = await queue.getJob(jobId);
  if (old) await old.remove();

  await prisma.generationProject.update({
    where: { id: projectId },
    data: { errorText: null },
  });

  await queue.add("full_generate", { projectId, kind: "full_generate" }, { jobId });
  console.log(JSON.stringify({ ok: true, projectId, jobId }));
  await queue.close();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    redis.disconnect();
  });
