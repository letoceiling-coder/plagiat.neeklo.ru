// @ts-nocheck
import os from "os";
import type { ResourceSnapshot, ResourceUsageSummary } from "../shared/types/production-validation.types";

export class ResourceSampler {
  private samples: ResourceSnapshot[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private redisMemoryBytes: number | null = null;
  private postgresLatencyMs: number | null = null;
  private postgresQueryCount = 0;

  setRedisMemory(bytes: number | null): void {
    this.redisMemoryBytes = bytes;
  }

  recordPostgresQuery(latencyMs: number): void {
    this.postgresQueryCount += 1;
    this.postgresLatencyMs = latencyMs;
  }

  start(intervalMs = 500): void {
    this.stop();
    this.capture();
    this.timer = setInterval(() => this.capture(), intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.capture();
  }

  private capture(): void {
    const mem = process.memoryUsage();
    this.samples.push({
      timestamp: new Date().toISOString(),
      memoryMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
      heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
      cpuLoad1m: Math.round(os.loadavg()[0] * 100) / 100,
      redisMemoryBytes: this.redisMemoryBytes,
      postgresLatencyMs: this.postgresLatencyMs,
    });
  }

  summarize(redisConnected: boolean, postgresConnected: boolean): ResourceUsageSummary {
    const memValues = this.samples.map((s) => s.memoryMb);
    const cpuValues = this.samples.map((s) => s.cpuLoad1m);
    const redisMem = this.samples.filter((s) => s.redisMemoryBytes != null).map((s) => s.redisMemoryBytes!);
    const pgLatencies = this.samples.filter((s) => s.postgresLatencyMs != null).map((s) => s.postgresLatencyMs!);

    const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    const peak = (arr: number[]) => (arr.length ? Math.max(...arr) : 0);

    return {
      memoryMb: {
        peak: Math.round(peak(memValues) * 10) / 10,
        avg: Math.round(avg(memValues) * 10) / 10,
        final: memValues.length ? memValues[memValues.length - 1] : 0,
      },
      cpuPercent: {
        peak: Math.round(peak(cpuValues) * 10) / 10,
        avg: Math.round(avg(cpuValues) * 10) / 10,
      },
      redis: {
        connected: redisConnected,
        memoryBytes: redisMem.length ? redisMem[redisMem.length - 1] : null,
        opsEstimate: this.samples.length,
      },
      postgresql: {
        connected: postgresConnected,
        queryCount: this.postgresQueryCount,
        avgLatencyMs: pgLatencies.length ? Math.round(avg(pgLatencies) * 10) / 10 : null,
      },
    };
  }
}
