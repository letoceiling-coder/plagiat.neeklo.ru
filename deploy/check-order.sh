#!/usr/bin/env bash
docker exec plagiat-backend-1 node -e '
const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();
p.order.findFirst({
  where: { status: "done" },
  orderBy: { createdAt: "desc" },
  select: { id: true, fileName: true, resultUrl: true, reportDetailedUrl: true }
}).then(o => { console.log(JSON.stringify(o, null, 2)); return p.$disconnect(); });
'
