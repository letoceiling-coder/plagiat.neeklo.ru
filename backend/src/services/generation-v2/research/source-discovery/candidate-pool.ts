// @ts-nocheck
import Redis from "ioredis";
import { env } from "../../../../config/env";
import type { ScoredSourceCandidate, SourceDiscoverySummary } from "../../shared/types/sources.types";

const TTL_SEC = 24 * 3600;

function redis(): Redis {
  return new Redis(env.redisUrl, { maxRetriesPerRequest: null });
}

function candidatesKey(projectId: string) {
  return `v2:disc:candidates:${projectId}`;
}

function summaryKey(projectId: string) {
  return `v2:disc:summary:${projectId}`;
}

export async function saveCandidatePool(
  projectId: string,
  candidates: ScoredSourceCandidate[],
  summary: SourceDiscoverySummary
): Promise<void> {
  const client = redis();
  try {
    await client.set(candidatesKey(projectId), JSON.stringify(candidates), "EX", TTL_SEC);
    await client.set(summaryKey(projectId), JSON.stringify(summary), "EX", TTL_SEC);
  } finally {
    client.disconnect();
  }
}

export async function loadCandidatePool(projectId: string): Promise<{
  candidates: ScoredSourceCandidate[];
  summary: SourceDiscoverySummary | null;
}> {
  const client = redis();
  try {
    const [rawC, rawS] = await Promise.all([
      client.get(candidatesKey(projectId)),
      client.get(summaryKey(projectId)),
    ]);
    return {
      candidates: rawC ? (JSON.parse(rawC) as ScoredSourceCandidate[]) : [],
      summary: rawS ? (JSON.parse(rawS) as SourceDiscoverySummary) : null,
    };
  } finally {
    client.disconnect();
  }
}

export async function clearCandidatePool(projectId: string): Promise<void> {
  const client = redis();
  try {
    await client.del(candidatesKey(projectId), summaryKey(projectId));
  } finally {
    client.disconnect();
  }
}
