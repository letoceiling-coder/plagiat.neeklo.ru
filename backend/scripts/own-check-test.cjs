/**
 * Проверка собственного сервиса: check_only + OpenRouter.
 * docker exec plagiat-backend-1 node scripts/own-check-test.cjs [docx]
 */
const fs = require("fs");
const path = require("path");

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
  if (!found[0]) throw new Error("Нет .docx — укажите путь аргументом");
  return found[0].p;
}

(async () => {
  const docxPath = pickDocx(process.argv[2]);
  const buffer = fs.readFileSync(docxPath);
  const fileName = path.basename(docxPath);
  console.log(`Документ: ${docxPath} (${Math.round(buffer.length / 1024)} KB)`);

  const prisma = require("../dist/lib/prisma").default;
  const { processOrder } = require("../dist/queue/processor");
  const { storage, orderKey } = require("../dist/services/storage");
  const { getSetting } = require("../dist/services/settings.service");

  const ai = await getSetting("ai_provider");
  const key = await getSetting("openrouter_api_key");
  console.log("ai_provider:", ai);
  console.log("openrouter_api_key:", key ? "ЗАДАН" : "не задан");

  const admin = await prisma.user.findFirst({ where: { role: "admin" }, orderBy: { createdAt: "asc" } });
  if (!admin) throw new Error("Нет admin user");

  const order = await prisma.order.create({
    data: {
      userId: admin.id,
      fileName,
      fileUrl: "",
      fileType: "docx",
      fileSize: buffer.length,
      mode: "check_only",
      status: "queued",
    },
  });
  const k = orderKey(order.id, fileName);
  await storage.save(buffer, k);
  await prisma.order.update({ where: { id: order.id }, data: { fileUrl: k } });

  const t0 = Date.now();
  await processOrder(order.id);
  const sec = ((Date.now() - t0) / 1000).toFixed(1);

  const done = await prisma.order.findUnique({ where: { id: order.id } });
  console.log(`\nСтатус: ${done.status} (${sec}s)`);
  console.log(`Оригинальность: ${done.scoreBefore}%`);
  console.log(`PDF: ${done.reportDetailedUrl || "(нет)"}`);
  console.log(`resultUrl: ${done.resultUrl || "(нет — ок для check_only)"}`);

  await prisma.$disconnect();
  process.exit(done.status === "done" && done.reportDetailedUrl ? 0 : 1);
})().catch(async (e) => {
  console.error("СБОЙ:", e);
  process.exit(1);
});
