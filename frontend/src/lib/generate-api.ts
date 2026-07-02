import axios from "axios";
import { getTrackedProjectIds, trackGenProject } from "./gen-project-store";

export const generateApi = axios.create({
  baseURL: "/api/generate",
  withCredentials: true,
});

export interface GenUsageSummary {
  totalCostUsd: number;
  totalTokens: number;
  models: string[];
  byModel: Record<string, { calls: number; tokens: number; costUsd: number }>;
  byPurpose: Record<string, { calls: number; tokens: number; costUsd: number }>;
}

export interface GenTiming {
  startedAt: string;
  confirmedAt?: string;
  completedAt?: string;
  durationMs?: number;
  durationFormatted?: string;
}

export interface GenProject {
  id: string;
  topic: string;
  status: string;
  progress: number;
  errorText?: string;
  scoreAp?: number | null;
  hasDocx?: boolean;
  hasPdf?: boolean;
  hasPreview?: boolean;
  usage?: GenUsageSummary | null;
  timing?: GenTiming | null;
}

export interface GenProjectListItem extends GenProject {
  createdAt: string;
  updatedAt: string;
}

export interface GenPlan {
  outline: unknown;
  minSources?: number;
  hardMinSources?: number;
  sources: Array<{
    id: string;
    title: string;
    authors: string[];
    year: number | null;
    url: string | null;
    provider: string;
  }>;
  status: string;
  progress: number;
  topic: string;
}

export async function startGeneration(topic: string) {
  const r = await generateApi.post<{ id: string }>("/start", { topic, workType: "vkr" });
  trackGenProject(r.data.id);
  return r.data;
}

export async function getProject(id: string) {
  const r = await generateApi.get<GenProject>(`/${id}`);
  return r.data;
}

export async function getPlan(id: string) {
  const r = await generateApi.get<GenPlan>(`/${id}/plan`);
  return r.data;
}

export async function savePlan(id: string, outline: unknown) {
  await generateApi.put(`/${id}/plan`, { outline });
}

export async function confirmPlan(id: string) {
  await generateApi.post(`/${id}/confirm`);
}

export async function adoptProject(id: string) {
  try {
    await generateApi.post(`/${id}/adopt`);
  } catch {
    /* ignore */
  }
}

export async function getProjects() {
  const ids = getTrackedProjectIds();
  await Promise.all(ids.map((id) => adoptProject(id)));
  const r = await generateApi.get<{ items: GenProjectListItem[] }>("/projects", {
    params: ids.length ? { ids: ids.join(",") } : undefined,
  });
  return r.data.items;
}

export async function getAllProjects() {
  const r = await generateApi.get<{ items: GenProjectListItem[] }>("/projects", {
    params: { all: 1 },
  });
  return r.data.items;
}

export { trackGenProject } from "./gen-project-store";
export { isInProgressStatus } from "./gen-project-store";

export async function getTodayCount() {
  const r = await generateApi.get<{ count: number }>("/stats/today");
  return r.data.count;
}

export function downloadUrl(id: string, format: "docx" | "pdf") {
  return `/api/generate/${id}/download/${format}`;
}

export function previewUrl(id: string) {
  return `/api/generate/${id}/preview`;
}

export function apiError(e: unknown): string {
  if (axios.isAxiosError(e)) return e.response?.data?.error || e.message;
  return e instanceof Error ? e.message : "Ошибка";
}
