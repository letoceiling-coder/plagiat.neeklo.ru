// @ts-nocheck
import fs from "fs";
import path from "path";
import type {
  AbTestAssignment,
  GenerationLearningRecord,
  PromptExperiment,
} from "../shared/types/continuous-learning.types";
import { LEARNING_DATA_DIR } from "./continuous-learning.constants";

function root(): string {
  const dir = path.resolve(process.cwd(), LEARNING_DATA_DIR);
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

export function saveLearningRecord(record: GenerationLearningRecord): void {
  const dir = path.join(root(), "records");
  fs.mkdirSync(dir, { recursive: true });
  writeJson(path.join(dir, `${record.projectId}.json`), record);

  const indexPath = path.join(root(), "index.json");
  let index: string[] = readJson(indexPath, []);
  index = [record.projectId, ...index.filter((id) => id !== record.projectId)].slice(0, 5000);
  writeJson(indexPath, index);
}

export function getLearningRecord(projectId: string): GenerationLearningRecord | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(root(), "records", `${projectId}.json`), "utf8"));
  } catch {
    return null;
  }
}

export function listLearningRecords(limit = 500): GenerationLearningRecord[] {
  const index: string[] = readJson(path.join(root(), "index.json"), []);
  const records: GenerationLearningRecord[] = [];
  for (const id of index.slice(0, limit)) {
    const r = getLearningRecord(id);
    if (r) records.push(r);
  }
  return records;
}

export function updateLearningRecord(projectId: string, patch: Partial<GenerationLearningRecord>): GenerationLearningRecord | null {
  const existing = getLearningRecord(projectId);
  if (!existing) return null;
  const updated = { ...existing, ...patch };
  saveLearningRecord(updated);
  return updated;
}

export function listExperiments(): PromptExperiment[] {
  return readJson(path.join(root(), "experiments.json"), []);
}

export function saveExperiment(exp: PromptExperiment): void {
  const list = listExperiments().filter((e) => e.id !== exp.id);
  list.unshift(exp);
  writeJson(path.join(root(), "experiments.json"), list.slice(0, 100));
}

export function getExperiment(id: string): PromptExperiment | null {
  return listExperiments().find((e) => e.id === id) ?? null;
}

export function saveAbAssignment(assignment: AbTestAssignment): void {
  const file = path.join(root(), "ab-assignments.json");
  const map = readJson<Record<string, AbTestAssignment>>(file, {});
  map[assignment.projectId] = assignment;
  writeJson(file, map);
}

export function getAbAssignment(projectId: string): AbTestAssignment | null {
  const map = readJson<Record<string, AbTestAssignment>>(path.join(root(), "ab-assignments.json"), {});
  return map[projectId] ?? null;
}
