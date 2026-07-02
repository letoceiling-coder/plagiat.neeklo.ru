import type { OrderStatus, ProcessMode } from "./types";

export function pct(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return n.toFixed(2).replace(".", ",") + "%";
}

export function formatDate(s: string): string {
  return new Date(s).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  queued: "В очереди",
  checking_before: "Проверка (до)",
  rewriting: "Рерайтинг",
  checking_after: "Проверка (после)",
  generating_report: "Формирование отчёта",
  done: "Готов",
  error: "Ошибка",
};

export const STATUS_COLOR: Record<OrderStatus, string> = {
  queued: "bg-ink-700/60 text-ink-200",
  checking_before: "bg-amber-500/15 text-amber-300",
  rewriting: "bg-brand-500/15 text-brand-300",
  checking_after: "bg-amber-500/15 text-amber-300",
  generating_report: "bg-violet-500/15 text-violet-300",
  done: "bg-emerald-500/15 text-emerald-300",
  error: "bg-red-500/15 text-red-300",
};

export const MODE_LABEL: Record<ProcessMode, string> = {
  uniqueness: "Повышение уникальности",
  deai: "Удаление AI-контента",
  full: "Комплексный",
  check_only: "Только проверка",
};

export function fileSize(bytes: number): string {
  if (!bytes) return "—";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} МБ` : `${Math.round(bytes / 1024)} КБ`;
}
