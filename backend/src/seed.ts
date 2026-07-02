import bcrypt from "bcryptjs";
import prisma from "./lib/prisma";
import { env } from "./config/env";
import { logger } from "./lib/logger";
import { DEFAULT_SETTINGS } from "./services/settings.service";

async function main() {
  // 1. Первый администратор
  const existing = await prisma.user.findUnique({
    where: { email: env.adminEmail },
  });
  if (!existing) {
    const passwordHash = await bcrypt.hash(env.adminPassword, 10);
    await prisma.user.create({
      data: {
        email: env.adminEmail,
        name: env.adminName,
        passwordHash,
        role: "admin",
      },
    });
    logger.info(`Создан администратор: ${env.adminEmail} / ${env.adminPassword}`);
  } else {
    logger.info(`Администратор уже существует: ${env.adminEmail}`);
  }

  // 2. Дефолтные настройки системы (если ещё не заданы)
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    const found = await prisma.setting.findUnique({ where: { key } });
    if (!found) {
      await prisma.setting.create({ data: { key, value, encrypted: false } });
    }
  }
  logger.info("Дефолтные настройки инициализированы");
}

main()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (e) => {
    logger.error("Ошибка сидирования", e);
    await prisma.$disconnect();
    process.exit(1);
  });
