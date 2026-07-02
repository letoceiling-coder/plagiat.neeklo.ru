const STORAGE_KEY = "gen_project_ids";
const MAX_TRACKED = 50;

export function getTrackedProjectIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function trackGenProject(id: string) {
  if (!id) return;
  const ids = getTrackedProjectIds().filter((x) => x !== id);
  ids.unshift(id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ids.slice(0, MAX_TRACKED)));
}

export function isInProgressStatus(status: string): boolean {
  return !["done", "error"].includes(status);
}
