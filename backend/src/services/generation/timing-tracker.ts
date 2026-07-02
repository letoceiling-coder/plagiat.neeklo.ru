import prisma from "../../lib/prisma";

export interface GenTiming {
  startedAt: string;
  confirmedAt?: string;
  completedAt?: string;
  durationMs?: number;
  durationFormatted?: string;
}

function formatDuration(ms: number): string {
  const sec = Math.floor(ms / 1000);
  const min = Math.floor(sec / 60);
  const h = Math.floor(min / 60);
  if (h > 0) return `${h} ч ${min % 60} мин`;
  if (min > 0) return `${min} мин ${sec % 60} сек`;
  return `${sec} сек`;
}

async function patchTiming(projectId: string, patch: Partial<GenTiming>) {
  const project = await prisma.generationProject.findUnique({
    where: { id: projectId },
    select: { metadata: true },
  });
  const meta = (project?.metadata as Record<string, unknown> | null) ?? {};
  const prev = (meta.timing as GenTiming | undefined) ?? {
    startedAt: new Date().toISOString(),
  };
  const next: GenTiming = { ...prev, ...patch };
  if (next.completedAt && next.startedAt) {
    next.durationMs = new Date(next.completedAt).getTime() - new Date(next.startedAt).getTime();
    if (next.durationMs > 0) next.durationFormatted = formatDuration(next.durationMs);
  }
  await prisma.generationProject.update({
    where: { id: projectId },
    data: { metadata: { ...meta, timing: next } as object },
  });
  return next;
}

export async function markGenStarted(projectId: string) {
  return patchTiming(projectId, { startedAt: new Date().toISOString() });
}

export async function markGenConfirmed(projectId: string) {
  return patchTiming(projectId, { confirmedAt: new Date().toISOString() });
}

export async function markGenCompleted(projectId: string) {
  return patchTiming(projectId, { completedAt: new Date().toISOString() });
}

export function getTimingFromMetadata(metadata: unknown): GenTiming | null {
  if (!metadata || typeof metadata !== "object") return null;
  return ((metadata as Record<string, unknown>).timing as GenTiming) ?? null;
}
