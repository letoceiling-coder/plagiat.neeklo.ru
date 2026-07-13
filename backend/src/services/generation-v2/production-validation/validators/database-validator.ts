// @ts-nocheck
import { env } from "../../../../config/env";
import { prisma } from "../../../../lib/prisma";
import type { ValidatorResult } from "../../shared/types/production-validation.types";

export async function validateDatabase(onQuery?: (latencyMs: number) => void): Promise<ValidatorResult> {
  const started = Date.now();
  if (!env.databaseUrl) {
    return {
      id: "database",
      name: "Database Validator",
      status: "skip",
      message: "DATABASE_URL not configured",
      durationMs: Date.now() - started,
    };
  }

  try {
    const qStart = Date.now();
    await prisma.$queryRaw`SELECT 1 AS ok`;
    const latencyMs = Date.now() - qStart;
    onQuery?.(latencyMs);

    const countResult = await prisma.$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(*)::bigint AS count FROM generation_v2_projects
    `.catch(() => [{ count: BigInt(0) }]);
    const projectCount = Number(countResult[0]?.count ?? 0);

    return {
      id: "database",
      name: "Database Validator",
      status: "pass",
      message: `PostgreSQL reachable (${latencyMs}ms), ${projectCount} V2 projects`,
      durationMs: Date.now() - started,
      details: { latencyMs, projectCount },
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Connection failed";
    return {
      id: "database",
      name: "Database Validator",
      status: "fail",
      message: msg,
      durationMs: Date.now() - started,
    };
  }
}
