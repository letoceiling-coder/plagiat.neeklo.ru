/*
 * Прогон сценариев на prod (Postgres + storage внутри Docker).
 *   C — check_only + own
 *   A — full + own + mock AI (быстро)
 *   B — check_only + external (если ANTIPLAGIAT_LOGIN/PASSWORD в .env)
 *
 * Запуск на сервере:
 *   docker exec plagiat-backend-1 node scripts/server-scenarios-test.cjs [path/to.docx]
 */
const fs = require("fs");
const path = require("path");

let pass = 0;
let fail = 0;
const ok = (n, c, e) => {
  c ? pass++ : fail++;
  console.log(`  ${c ? "PASS" : "FAIL"}  ${n}${e ? " — " + e : ""}`);
};

function pickDocx(custom) {
  if (custom && fs.existsSync(custom)) return custom;
  const storage = process.env.STORAGE_DIR || "/app/storage";
  const found = [];
  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const name of fs.readdirSync(dir)) {
      const p = path.join(dir, name);
      try {
        const st = fs.statSync(p);
        if (st.isDirectory()) walk(p);
        else if (/\.docx$/i.test(name) && st.size > 50000) found.push({ p, s: st.size });
      } catch {
        /* skip */
      }
    }
  }
  walk(storage);
  found.sort((a, b) => b.s - a.s);
  if (!found[0]) throw new Error("Нет .docx в storage — укажите путь аргументом");
  return found[0].p;
}

async function setSettings(prisma, patch) {
  for (const [key, value] of Object.entries(patch)) {
    await prisma.setting.upsert({
      where: { key },
      create: { key, value, encrypted: false },
      update: { value },
    });
  }
}

async function runCase(label, prisma, processOrder, storage, orderKey, adminId, buffer, fileName, mode, settings) {
  console.log(`\n=== ${label} ===`);
  await setSettings(prisma, settings);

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
  const sec = ((Date.now() - t0) / 1000).toFixed(1);

  const done = await prisma.order.findUnique({ where: { id: order.id } });
  ok("status done", done.status === "done", `${sec}s`);
  ok("scoreBefore", typeof done.scoreBefore === "number", `${done.scoreBefore}%`);
  ok("PDF отчёт", Boolean(done.reportDetailedUrl), done.reportDetailedUrl || "");

  if (mode === "check_only") {
    ok("без resultUrl", !done.resultUrl, "");
    ok("scoreAfter=before", done.scoreAfter === done.scoreBefore, `${done.scoreAfter}%`);
  } else {
    ok("result docx", Boolean(done.resultUrl), "");
    ok(
      "улучшение или стабильность",
      (done.scoreAfter ?? 0) >= (done.scoreBefore ?? 0) - 2,
      `${done.scoreBefore}% → ${done.scoreAfter}%`
    );
  }
  return done;
}

(async () => {
  const docxPath = pickDocx(process.argv[2]);
  const buffer = fs.readFileSync(docxPath);
  const fileName = path.basename(docxPath);
  console.log(`Документ: ${docxPath} (${Math.round(buffer.length / 1024)} KB)`);

  const prisma = require("../dist/lib/prisma").default;
  const { processOrder } = require("../dist/queue/processor");
  const { storage, orderKey } = require("../dist/services/storage");

  const admin = await prisma.user.findFirst({ where: { role: "admin" }, orderBy: { createdAt: "asc" } });
  if (!admin) throw new Error("Нет admin user");

  await runCase("C check_only + own", prisma, processOrder, storage, orderKey, admin.id, buffer, fileName, "check_only", {
    antiplagiat_provider: "own",
    ai_provider: "mock",
  });

  await runCase("A full + own + mock AI", prisma, processOrder, storage, orderKey, admin.id, buffer, fileName, "full", {
    antiplagiat_provider: "own",
    ai_provider: "mock",
    rewrite_max_iterations: "1",
    target_uniqueness: "75",
  });

  const extLogin = process.env.ANTIPLAGIAT_LOGIN || "";
  const extPass = process.env.ANTIPLAGIAT_PASSWORD || "";
  if (extLogin && extPass) {
    await runCase("B check_only + external AP", prisma, processOrder, storage, orderKey, admin.id, buffer, fileName, "check_only", {
      antiplagiat_provider: "external",
      antiplagiat_login: extLogin,
      antiplagiat_password: extPass,
      ai_provider: "mock",
    });
  } else {
    console.log("\n=== B external AP === SKIP (ANTIPLAGIAT_LOGIN/PASSWORD не заданы в .env)");
  }

  await prisma.$disconnect();
  console.log(`\n========== ИТОГ: ${pass} PASS / ${fail} FAIL ==========\n`);
  process.exit(fail > 0 ? 1 : 0);
})().catch(async (e) => {
  console.error("СБОЙ:", e);
  process.exit(1);
});
