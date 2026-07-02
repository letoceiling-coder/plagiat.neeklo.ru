#!/usr/bin/env bash
# Исправляет битые имена файлов в уже существующих заказах.
docker exec plagiat-backend-1 node -e '
const { PrismaClient } = require("@prisma/client");
const { fixFilenameEncoding } = require("./dist/utils/filename");
const p = new PrismaClient();
(async () => {
  const orders = await p.order.findMany({ select: { id: true, fileName: true } });
  let n = 0;
  for (const o of orders) {
    const fixed = fixFilenameEncoding(o.fileName);
    if (fixed !== o.fileName) {
      await p.order.update({ where: { id: o.id }, data: { fileName: fixed } });
      n++;
    }
  }
  console.log("fixed", n, "of", orders.length);
  await p.$disconnect();
})();
'
