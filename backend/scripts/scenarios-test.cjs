/*
 * Прогон сценариев A/B/C на реальном docx:
 *   A — own-engine + рерайт (full)
 *   B — external AP (если заданы ANTIPLAGIAT_LOGIN/PASSWORD)
 *   C — check_only без рерайта
 *
 * Запуск (из backend/ после npm run build):
 *   node scripts/scenarios-test.cjs
 *   node scripts/scenarios-test.cjs "C:\path\to\file.docx"
 */
const path = require("path");
const fs = require("fs");
const { execSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const PORT = 55433;

process.env.DATABASE_URL = `postgresql://postgres:postgres@localhost:${PORT}/antiplagiat?schema=public`;
process.env.CRYPTO_KEY = "0".repeat(64);
process.env.STORAGE_DIR = path.join(ROOT, "storage_scenarios_test");
process.env.AI_PROVIDER = process.env.AI_PROVIDER || "mock";
process.env.ANTIPLAGIAT_PROVIDER = process.env.ANTIPLAGIAT_PROVIDER || "own";

let pass = 0;
let fail = 0;
const ok = (n, c, e) => {
  c ? pass++ : fail++;
  console.log(`  ${c ? "PASS" : "FAIL"}  ${n}${e ? " — " + e : ""}`);
};

function findDocx(customPath) {
  if (customPath && fs.existsSync(customPath)) return customPath;
  const dirs = [
    path.join(process.env.USERPROFILE || "", "Downloads"),
    path.join(process.env.USERPROFILE || "", "Downloads", "Telegram Desktop"),
    path.join(process.env.HOME || "", "Downloads"),
  ].filter(Boolean);
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.toLowerCase().endsWith(".docx"))
      .map((f) => ({ f, p: path.join(dir, f), s: fs.statSync(path.join(dir, f)).size }))
      .sort((a, b) => b.s - a.s);
    if (files[0]) return files[0].p;
  }
  throw new Error("Не найден .docx — передайте путь аргументом");
}

async function runScenario(label, prisma, processOrder, storage, orderKey, adminId, buffer, fileName, mode, settings) {
  console.log(`\n=== ${label} (mode=${mode}) ===`);
  for (const [k, v] of Object.entries(settings)) {
    await prisma.setting.upsert({
      where: { key: k },
      create: { key: k, value: v, encrypted: false },
      update: { value: v },
    });
  }

  const order = await prisma.order.create({
    data: {
      userId: adminId,
      fileName,
      fileUrl: "",
      fileType: "docx",
      fileSize: buffer.length,
      mode,
      status: "queued",
    },
  });
  const key = orderKey(order.id, fileName);
  await storage.save(buffer, key);
  await prisma.order.update({ where: { id: order.id }, data: { fileUrl: key } });

  const t0 = Date.now();
  await processOrder(order.id);
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);

  const done = await prisma.order.findUnique({ where: { id: order.id }, include: { logs: true } });
  ok(`${label}: status done`, done.status === "done", `${elapsed}s`);
  ok(`${label}: scoreBefore`, typeof done.scoreBefore === "number", `${done.scoreBefore}%`);
  ok(`${label}: reportData`, Boolean(done.reportData?.before), "");
  ok(`${label}: PDF отчёт`, Boolean(done.reportDetailedUrl) && (await storage.exists(done.reportDetailedUrl)));

  if (mode === "check_only") {
    ok(`${label}: без result docx`, !done.resultUrl, "");
    ok(`${label}: scoreAfter = before`, done.scoreAfter === done.scoreBefore, `${done.scoreAfter}%`);
  } else {
    ok(`${label}: result docx`, Boolean(done.resultUrl) && (await storage.exists(done.resultUrl)), "");
    ok(
      `${label}: улучшение`,
      (done.scoreAfter ?? 0) >= (done.scoreBefore ?? 0) - 1,
      `${done.scoreBefore}% → ${done.scoreAfter}%`
    );
  }

  return done;
}

(async () => {
  let EmbeddedPostgres;
  try {
    EmbeddedPostgres = require("embedded-postgres").default || require("embedded-postgres");
  } catch {
    console.error("Установите: npm install --no-save embedded-postgres");
    process.exit(2);
  }

  const docxPath = findDocx(process.argv[2]);
  const buffer = fs.readFileSync(docxPath);
  const fileName = path.basename(docxPath);
  console.log(`Документ: ${docxPath} (${(buffer.length / 1024).toFixed(0)} KB)`);

  const dataDir = path.join(ROOT, ".pgdata_scenarios");
  fs.rmSync(dataDir, { recursive: true, force: true });
  fs.rmSync(process.env.STORAGE_DIR, { recursive: true, force: true });

  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: "postgres",
    password: "postgres",
    port: PORT,
    persistent: false,
  });

  await pg.initialise();
  await pg.start();
  await pg.createDatabase("antiplagiat");

  try {
    execSync("npx prisma migrate deploy", { cwd: ROOT, env: process.env, stdio: "inherit" });

    const prisma = require("../dist/lib/prisma").default;
    const { DEFAULT_SETTINGS } = require("../dist/services/settings.service");
    const { processOrder } = require("../dist/queue/processor");
    const { storage, orderKey } = require("../dist/services/storage");
    const bcrypt = require("bcryptjs");

    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      await prisma.setting.upsert({
        where: { key },
        create: { key, value, encrypted: false },
        update: {},
      });
    }
    const admin = await prisma.user.create({
      data: {
        email: "admin@test.local",
        name: "Test",
        passwordHash: await bcrypt.hash("test", 10),
        role: "admin",
      },
    });

    await runScenario("C — check_only", prisma, processOrder, storage, orderKey, admin.id, buffer, fileName, "check_only", {
      antiplagiat_provider: "own",
      ai_provider: "mock",
    });

    await runScenario("A — full + own-engine", prisma, processOrder, storage, orderKey, admin.id, buffer, fileName, "full", {
      antiplagiat_provider: "own",
      ai_provider: "mock",
      rewrite_max_iterations: "1",
      target_uniqueness: "75",
    });

    const extLogin = process.env.ANTIPLAGIAT_LOGIN || "";
    const extPass = process.env.ANTIPLAGIAT_PASSWORD || "";
    if (extLogin && extPass) {
      await runScenario("B — external AP + uniqueness", prisma, processOrder, storage, orderKey, admin.id, buffer, fileName, "uniqueness", {
        antiplagiat_provider: "external",
        antiplagiat_login: extLogin,
        antiplagiat_password: extPass,
        ai_provider: "mock",
      });
    } else {
      console.log("\n=== B — external AP === SKIP (нет ANTIPLAGIAT_LOGIN/PASSWORD в env)");
    }

    await prisma.$disconnect();
  } finally {
    await pg.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
    fs.rmSync(process.env.STORAGE_DIR, { recursive: true, force: true });
  }

  console.log(`\n========== СЦЕНАРИИ: ${pass} PASS / ${fail} FAIL ==========\n`);
  process.exit(fail > 0 ? 1 : 0);
})().catch((e) => {
  console.error("СБОЙ:", e);
  process.exit(1);
});
