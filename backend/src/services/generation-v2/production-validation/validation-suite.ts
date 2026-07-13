// @ts-nocheck
import type { ValidationRunResult } from "../shared/types/production-validation.types";
import { PRODUCTION_VALIDATION_PHASE } from "./production-validation.constants";
import { ResourceSampler } from "./resource-sampler";
import { validateEnvironment } from "./validators/environment-validator";
import { checkDependencies } from "./validators/dependency-checker";
import { validateDatabase } from "./validators/database-validator";
import { validateRedis } from "./validators/redis-validator";
import { validateOpenRouter } from "./validators/openrouter-validator";
import { validateStorage } from "./validators/storage-validator";
import { validatePipeline } from "./validators/pipeline-validator";
import { runAllBenchmarkScenarios } from "./runners/benchmark-runner";
import { runFailureInjectionTests } from "./tests/failure-injection";
import { runStressTest } from "./tests/stress-test";
import { runMemoryLeakTest } from "./tests/memory-leak-test";
import { runRecoveryTest } from "./tests/recovery-test";
import { saveValidationRun } from "./validation-store";

let seq = 0;

function computeReadinessScore(validators: ValidationRunResult["validators"], scenarios: ValidationRunResult["scenarios"]): number {
  let score = 100;
  for (const v of validators) {
    if (v.status === "fail") score -= 15;
    if (v.status === "warn") score -= 5;
    if (v.status === "skip") score -= 3;
  }
  const avgSuccess = scenarios.length
    ? scenarios.reduce((s, c) => s + c.successRate, 0) / scenarios.length
    : 100;
  if (avgSuccess < 95) score -= (95 - avgSuccess) * 0.5;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export interface RunValidationSuiteOptions {
  skipScenarios?: boolean;
  skipWriterTests?: boolean;
  scenarioFilter?: string;
  stressConcurrency?: number;
  memoryIterations?: number;
}

export async function runProductionValidationSuite(options?: RunValidationSuiteOptions): Promise<ValidationRunResult> {
  seq += 1;
  const runId = `pv-${Date.now()}-${seq}`;
  const startedAt = new Date().toISOString();
  const started = Date.now();
  const sampler = new ResourceSampler();
  sampler.start(1000);

  const validators = await Promise.all([
    validateEnvironment(),
    checkDependencies(),
    validateDatabase((ms) => sampler.recordPostgresQuery(ms)),
    validateRedis((bytes) => sampler.setRedisMemory(bytes)),
    validateOpenRouter(),
    validateStorage(),
    validatePipeline(),
  ]);

  const redisConnected = validators.find((v) => v.id === "redis")?.status === "pass";
  const postgresConnected = validators.find((v) => v.id === "database")?.status === "pass";

  let scenarios: ValidationRunResult["scenarios"] = [];
  if (!options?.skipScenarios) {
    scenarios = await runAllBenchmarkScenarios(sampler, { redisConnected, postgresConnected });
  } else {
    const { getLastValidationRun } = await import("./validation-store");
    scenarios = getLastValidationRun()?.scenarios ?? [];
  }

  const failureInjection = await runFailureInjectionTests();
  const recoveryTest = await runRecoveryTest();
  const stressTest = options?.skipWriterTests
    ? {
        concurrency: 0,
        iterations: 0,
        successRate: 100,
        avgLatencyMs: 0,
        p95LatencyMs: 0,
        errors: [],
        durationMs: 0,
      }
    : await runStressTest({ concurrency: options?.stressConcurrency });
  const memoryLeakTest = options?.skipWriterTests
    ? {
        iterations: 0,
        initialHeapMb: 0,
        finalHeapMb: 0,
        growthMb: 0,
        growthPercent: 0,
        leakSuspected: false,
        durationMs: 0,
      }
    : await runMemoryLeakTest(options?.memoryIterations);

  sampler.stop();

  const validatorFails = validators.filter((v) => v.status === "fail");
  const avgSuccess = scenarios.length ? scenarios.reduce((s, c) => s + c.successRate, 0) / scenarios.length : 100;
  const productionReady =
    validatorFails.length === 0 &&
    !memoryLeakTest.leakSuspected &&
    recoveryTest.checkpointModuleOk &&
    avgSuccess >= 90;

  const readinessScore = computeReadinessScore(validators, scenarios);

  const result: ValidationRunResult = {
    runId,
    phase: PRODUCTION_VALIDATION_PHASE,
    startedAt,
    finishedAt: new Date().toISOString(),
    durationMs: Date.now() - started,
    validators,
    scenarios,
    failureInjection,
    stressTest,
    memoryLeakTest,
    recoveryTest,
    productionReady,
    readinessScore,
  };

  saveValidationRun(result);
  return result;
}
