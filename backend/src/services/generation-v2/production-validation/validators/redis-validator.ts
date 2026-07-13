// @ts-nocheck
import Redis from "ioredis";
import { env } from "../../../../config/env";
import type { ValidatorResult } from "../../shared/types/production-validation.types";

export async function validateRedis(onMemory?: (bytes: number) => void): Promise<ValidatorResult> {
  const started = Date.now();
  const client = new Redis(env.redisUrl, {
    maxRetriesPerRequest: 1,
    connectTimeout: 3000,
    lazyConnect: true,
  });

  try {
    await client.connect();
    const pong = await client.ping();
    const info = await client.info("memory");
    const usedMatch = info.match(/used_memory:(\d+)/);
    const usedBytes = usedMatch ? Number(usedMatch[1]) : null;
    if (usedBytes != null) onMemory?.(usedBytes);

    const dbsize = await client.dbsize();

    return {
      id: "redis",
      name: "Redis Validator",
      status: pong === "PONG" ? "pass" : "warn",
      message: `Redis OK, ${dbsize} keys, memory ${usedBytes ?? "?"} bytes`,
      durationMs: Date.now() - started,
      details: { pong, dbsize, usedMemoryBytes: usedBytes, url: env.redisUrl.replace(/:[^:@]+@/, ":***@") },
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Redis unreachable";
    return {
      id: "redis",
      name: "Redis Validator",
      status: "fail",
      message: msg,
      durationMs: Date.now() - started,
      details: { url: env.redisUrl },
    };
  } finally {
    client.disconnect();
  }
}
