import { Router } from "express";
import prisma from "../lib/prisma";
import { requireAuth, requireAdmin } from "../auth/middleware";

const router = Router();
router.use(requireAuth, requireAdmin);

/* GET /api/stats — агрегированная статистика для админки. */
router.get("/", async (_req, res) => {
  const [total, done, errored, processing] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { status: "done" } }),
    prisma.order.count({ where: { status: "error" } }),
    prisma.order.count({
      where: { status: { in: ["queued", "checking_before", "rewriting", "checking_after", "generating_report"] } },
    }),
  ]);

  const agg = await prisma.order.aggregate({
    where: { status: "done" },
    _avg: { scoreBefore: true, scoreAfter: true },
  });

  // Топ операторов по числу обработанных работ.
  const grouped = await prisma.order.groupBy({
    by: ["userId"],
    where: { status: "done" },
    _count: { _all: true },
    _avg: { scoreAfter: true },
  });
  const userIds = grouped.map((g) => g.userId).filter(Boolean) as string[];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true },
  });
  const nameMap = new Map(users.map((u) => [u.id, u.name]));
  const topOperators = grouped
    .map((g) => ({
      userId: g.userId,
      name: g.userId ? nameMap.get(g.userId) ?? "—" : "—",
      count: g._count._all,
      avgAfter: g._avg.scoreAfter ?? 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const avgBefore = agg._avg.scoreBefore ?? 0;
  const avgAfter = agg._avg.scoreAfter ?? 0;

  return res.json({
    total,
    done,
    errored,
    processing,
    avgBefore: Math.round(avgBefore * 100) / 100,
    avgAfter: Math.round(avgAfter * 100) / 100,
    avgGain: Math.round((avgAfter - avgBefore) * 100) / 100,
    topOperators,
  });
});

export default router;
