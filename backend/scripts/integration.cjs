/*
 * Интеграционный тест полного конвейера на РЕАЛЬНОЙ базе PostgreSQL
 * (через embedded-postgres, без Docker и без Redis — очередь не нужна,
 * вызываем processOrder напрямую).
 */
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const PORT = 55432;

process.env.DATABASE_URL = `postgresql://postgres:postgres@localhost:${PORT}/antiplagiat?schema=public`;
process.env.CRYPTO_KEY = "0".repeat(64);
process.env.STORAGE_DIR = path.join(ROOT, "storage_test");
process.env.AI_PROVIDER = "mock";
process.env.ANTIPLAGIAT_PROVIDER = "mock";

let pass = 0, fail = 0;
const ok = (n, c, e) => { c ? pass++ : fail++; console.log(`  ${c ? "PASS" : "FAIL"}  ${n}${e ? " — " + e : ""}`); };

(async () => {
  let EmbeddedPostgres;
  try {
    EmbeddedPostgres = require("embedded-postgres").default || require("embedded-postgres");
  } catch {
    console.error(
      "Для интеграционного теста установите embedded-postgres:\n" +
        "  npm install --no-save embedded-postgres\n" +
        "(альтернатива: поднимите Postgres через `docker compose up -d` и используйте обычные миграции)"
    );
    process.exit(2);
  }
  const dataDir = path.join(ROOT, ".pgdata_test");
  fs.rmSync(dataDir, { recursive: true, force: true });

  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: "postgres",
    password: "postgres",
    port: PORT,
    persistent: false,
  });

  console.log("[pg] initialise…");
  await pg.initialise();
  console.log("[pg] start…");
  await pg.start();
  await pg.createDatabase("antiplagiat");
  console.log("[pg] запущен на порту", PORT);

  try {
    console.log("[prisma] db push…");
    execSync("npx prisma db push --skip-generate --accept-data-loss", {
      cwd: ROOT, env: process.env, stdio: "inherit",
    });

    // Подключаем собранный код
    const prisma = require("../dist/lib/prisma").default;
    const { DEFAULT_SETTINGS } = require("../dist/services/settings.service");
    const { processOrder } = require("../dist/queue/processor");
    const { storage, orderKey } = require("../dist/services/storage");
    const bcrypt = require("bcryptjs");

    // Сид настроек + админа
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      await prisma.setting.upsert({ where: { key }, create: { key, value, encrypted: false }, update: {} });
    }
    const admin = await prisma.user.create({
      data: { email: "admin@local", name: "Admin", passwordHash: await bcrypt.hash("admin123", 10), role: "admin" },
    });
    ok("DB: админ создан", Boolean(admin.id));
    const settingsCount = await prisma.setting.count();
    ok("DB: настройки засеяны", settingsCount > 0, `${settingsCount} ключей`);

    // Реальный документ
    const dir = path.join(process.env.USERPROFILE, "Downloads", "Telegram Desktop");
    const docx = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".docx"))
      .map((f) => ({ f, s: fs.statSync(path.join(dir, f)).size })).sort((a, b) => b.s - a.s)[0];
    const buffer = fs.readFileSync(path.join(dir, docx.f));

    // Создаём заказ + сохраняем файл
    const order = await prisma.order.create({
      data: { userId: admin.id, fileName: docx.f, fileUrl: "", fileType: "docx", fileSize: buffer.length, mode: "full", status: "queued" },
    });
    const key = orderKey(order.id, docx.f);
    await storage.save(buffer, key);
    await prisma.order.update({ where: { id: order.id }, data: { fileUrl: key } });
    console.log(`[order] ${order.id} (${docx.f})`);

    // ЗАПУСК ПОЛНОГО КОНВЕЙЕРА
    console.log("[pipeline] processOrder…");
    await processOrder(order.id);

    // Проверки
    const done = await prisma.order.findUnique({ where: { id: order.id }, include: { logs: true } });
    ok("pipeline: статус done", done.status === "done", done.status);
    ok("pipeline: scoreBefore задан", typeof done.scoreBefore === "number", `${done.scoreBefore}%`);
    ok("pipeline: scoreAfter > before", (done.scoreAfter ?? 0) > (done.scoreBefore ?? 100), `${done.scoreBefore}% -> ${done.scoreAfter}%`);
    ok("pipeline: result .docx сохранён", Boolean(done.resultUrl) && (await storage.exists(done.resultUrl)));
    ok("pipeline: подробный PDF сохранён", Boolean(done.reportDetailedUrl) && (await storage.exists(done.reportDetailedUrl)));
    ok("pipeline: reportData заполнен", done.reportData && Array.isArray(done.reportData.fragments));
    ok("pipeline: QueueLog пишется", done.logs.length >= 6, `${done.logs.length} шагов`);

    await prisma.$disconnect();
  } finally {
    console.log("[pg] stop…");
    await pg.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
    fs.rmSync(process.env.STORAGE_DIR, { recursive: true, force: true });
  }

  console.log(`\n========== ИНТЕГРАЦИЯ: ${pass} PASS / ${fail} FAIL ==========\n`);
  process.exit(fail > 0 ? 1 : 0);
})().catch((e) => { console.error("СБОЙ:", e); process.exit(1); });
