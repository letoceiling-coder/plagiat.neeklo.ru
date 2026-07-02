#!/usr/bin/env bash
docker exec plagiat-backend-1 node -e '
const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();
p.order.findUnique({ where: { id: "487996c8-750d-45f5-adeb-814abdb35c49" } })
  .then(o => console.log(o ? { id: o.id, fileName: o.fileName, resultUrl: o.resultUrl, reportDetailedUrl: o.reportDetailedUrl, status: o.status } : "not found"))
  .finally(() => p.$disconnect());
'
