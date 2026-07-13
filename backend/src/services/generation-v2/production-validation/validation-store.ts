// @ts-nocheck
import fs from "fs";
import path from "path";
import type { ValidationRunResult } from "../shared/types/production-validation.types";
import { VALIDATION_DATA_DIR } from "./production-validation.constants";

function dataRoot(): string {
  const root = path.resolve(process.cwd(), VALIDATION_DATA_DIR);
  fs.mkdirSync(root, { recursive: true });
  return root;
}

export function saveValidationRun(result: ValidationRunResult): void {
  const dir = dataRoot();
  fs.writeFileSync(path.join(dir, "last-run.json"), JSON.stringify(result, null, 2), "utf8");
  fs.writeFileSync(path.join(dir, `run-${result.runId}.json`), JSON.stringify(result, null, 2), "utf8");

  const historyPath = path.join(dir, "history.json");
  let history: Array<{ runId: string; at: string; readinessScore: number; avgQuality: number }> = [];
  try {
    history = JSON.parse(fs.readFileSync(historyPath, "utf8"));
  } catch {
    /* fresh */
  }

  const avgQuality =
    result.scenarios.length
      ? Math.round((result.scenarios.reduce((s, c) => s + c.qualityScore, 0) / result.scenarios.length) * 10) / 10
      : 0;

  history.unshift({
    runId: result.runId,
    at: result.finishedAt,
    readinessScore: result.readinessScore,
    avgQuality,
  });
  history = history.slice(0, 20);
  fs.writeFileSync(historyPath, JSON.stringify(history, null, 2), "utf8");
}

export function getLastValidationRun(): ValidationRunResult | null {
  try {
    const raw = fs.readFileSync(path.join(dataRoot(), "last-run.json"), "utf8");
    return JSON.parse(raw) as ValidationRunResult;
  } catch {
    return null;
  }
}

export function getValidationHistory(): Array<{ runId: string; at: string; readinessScore: number; avgQuality: number }> {
  try {
    return JSON.parse(fs.readFileSync(path.join(dataRoot(), "history.json"), "utf8"));
  } catch {
    return [];
  }
}

export function listValidationRuns(): string[] {
  const dir = dataRoot();
  return fs
    .readdirSync(dir)
    .filter((f) => f.startsWith("run-") && f.endsWith(".json"))
    .map((f) => f.replace(/^run-/, "").replace(/\.json$/, ""));
}
