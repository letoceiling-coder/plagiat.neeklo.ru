// @ts-nocheck
import fs from "fs";
import path from "path";
import type { BenchmarkRunResult, RegressionRunRecord } from "../shared/types/writer-quality.types";

const DATA_DIR = path.join(process.cwd(), "data", "writer-quality");
const HISTORY_FILE = path.join(DATA_DIR, "regression-history.json");
const LAST_BENCHMARK_FILE = path.join(DATA_DIR, "last-benchmark.json");

let lastBenchmark: BenchmarkRunResult | null = null;
let regressionHistory: RegressionRunRecord[] = [];

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadHistory() {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      regressionHistory = JSON.parse(fs.readFileSync(HISTORY_FILE, "utf-8")) as RegressionRunRecord[];
    }
  } catch {
    regressionHistory = [];
  }
}

function saveHistory() {
  ensureDir();
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(regressionHistory.slice(-50), null, 2), "utf-8");
}

loadHistory();
try {
  if (fs.existsSync(LAST_BENCHMARK_FILE)) {
    lastBenchmark = JSON.parse(fs.readFileSync(LAST_BENCHMARK_FILE, "utf-8")) as BenchmarkRunResult;
  }
} catch {
  lastBenchmark = null;
}

export function setLastBenchmark(run: BenchmarkRunResult) {
  lastBenchmark = run;
  ensureDir();
  fs.writeFileSync(LAST_BENCHMARK_FILE, JSON.stringify(run), "utf-8");
  const prev = regressionHistory[regressionHistory.length - 1];
  const record: RegressionRunRecord = {
    runId: run.runId,
    at: run.finishedAt,
    avgOverall: run.avgOverall,
    casesPassed: run.casesPassed,
    casesTotal: run.casesTotal,
    deltaFromPrevious: prev ? Math.round((run.avgOverall - prev.avgOverall) * 10) / 10 : null,
    writerVersion: run.writerVersion,
  };
  regressionHistory.push(record);
  saveHistory();
}

export function getLastBenchmark(): BenchmarkRunResult | null {
  return lastBenchmark;
}

export function getRegressionHistory(): RegressionRunRecord[] {
  return [...regressionHistory];
}

export function getRegressionHistoryFromDisk(): RegressionRunRecord[] {
  loadHistory();
  return [...regressionHistory];
}
