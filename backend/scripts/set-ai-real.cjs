/** Одноразово: ai_provider=real в БД */
const prisma = require("../dist/lib/prisma").default;

(async () => {
  await prisma.setting.upsert({
    where: { key: "ai_provider" },
    create: { key: "ai_provider", value: "real", encrypted: false },
    update: { value: "real" },
  });
  console.log("ai_provider -> real");
  await prisma.$disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
