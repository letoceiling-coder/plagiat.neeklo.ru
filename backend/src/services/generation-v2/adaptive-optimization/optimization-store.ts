// @ts-nocheck
import fs from "fs";
import path from "path";
import type {
  ConfigVersion,
  OptimizationCandidate,
  OptimizationHistoryEntry,
  SimulationResult,
} from "../shared/types/adaptive-optimization.types";
import { OPTIMIZATION_DATA_DIR } from "./adaptive-optimization.constants";

function root(): string {
  const dir = path.resolve(process.cwd(), OPTIMIZATION_DATA_DIR);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, data: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

export function listCandidates(): OptimizationCandidate[] {
  return readJson(path.join(root(), "candidates.json"), []);
}

export function saveCandidate(c: OptimizationCandidate): void {
  const list = listCandidates().filter((x) => x.id !== c.id);
  list.unshift(c);
  writeJson(path.join(root(), "candidates.json"), list.slice(0, 200));
}

export function getCandidate(id: string): OptimizationCandidate | null {
  return listCandidates().find((c) => c.id === id) ?? null;
}

export function listSimulations(): SimulationResult[] {
  return readJson(path.join(root(), "simulations.json"), []);
}

export function saveSimulation(s: SimulationResult): void {
  const list = listSimulations().filter((x) => x.simulationId !== s.simulationId);
  list.unshift(s);
  writeJson(path.join(root(), "simulations.json"), list.slice(0, 500));
}

export function listConfigVersions(): ConfigVersion[] {
  return readJson(path.join(root(), "config-versions.json"), []);
}

export function saveConfigVersion(v: ConfigVersion): void {
  const list = listConfigVersions();
  for (const item of list) {
    if (item.status === "active" && v.status === "active") item.status = "superseded";
  }
  list.push(v);
  writeJson(path.join(root(), "config-versions.json"), list);
}

export function replaceConfigVersions(list: ConfigVersion[]): void {
  writeJson(path.join(root(), "config-versions.json"), list);
}

export function getActiveConfigVersion(): ConfigVersion | null {
  const versions = listConfigVersions();
  return [...versions].reverse().find((v) => v.status === "active") ?? null;
}

export function listHistory(): OptimizationHistoryEntry[] {
  return readJson(path.join(root(), "history.json"), []);
}

export function appendHistory(entry: OptimizationHistoryEntry): void {
  const list = listHistory();
  list.unshift(entry);
  writeJson(path.join(root(), "history.json"), list.slice(0, 500));
}

export function getMeta(): { lastCycleAt: string | null } {
  return readJson(path.join(root(), "meta.json"), { lastCycleAt: null });
}

export function setMeta(patch: Partial<{ lastCycleAt: string | null }>): void {
  writeJson(path.join(root(), "meta.json"), { ...getMeta(), ...patch });
}

export function getBaselineSnapshot(): Record<string, unknown> {
  return readJson(path.join(root(), "baseline-config.json"), {
    prompt: "writer-mvp@3C",
    model: "anthropic/claude-3.5-sonnet",
    tokenBudget: 8000,
    lengthPlanner: "default",
    contextCompression: "standard",
    citationStrategy: "gost-max-3",
    terminologyStrategy: "domain-strict",
    academicStyleStrategy: "formal-vkr",
  });
}

export function saveBaselineSnapshot(snapshot: Record<string, unknown>): void {
  writeJson(path.join(root(), "baseline-config.json"), snapshot);
}
