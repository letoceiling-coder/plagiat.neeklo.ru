import clsx from "clsx";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import type { OrderStatus } from "../lib/types";
import { STATUS_COLOR, STATUS_LABEL, pct } from "../lib/format";
import { AnimatedNumber } from "./motion";

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={clsx("chip", STATUS_COLOR[status])}>
      {(status !== "done" && status !== "error") && (
        <Loader2 className="h-3 w-3 animate-spin" />
      )}
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx("animate-spin", className)} />;
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function ScoreCard({
  title,
  scores,
  accent,
}: {
  title: string;
  scores: { originality: number; matches: number; citations: number };
  accent?: "before" | "after";
}) {
  return (
    <motion.div
      className="card flex-1 p-5"
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
    >
      <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">
        {title}
      </div>
      <div
        className={clsx(
          "mt-1 text-4xl font-extrabold",
          accent === "after" ? "text-emerald-300" : "text-brand-300"
        )}
      >
        <AnimatedNumber value={scores.originality} decimals={1} suffix="%" />
      </div>
      <div className="mb-3 text-xs text-ink-400">оригинальность</div>
      <div className="space-y-1.5 text-sm">
        <div className="flex justify-between border-t border-white/5 pt-1.5 text-ink-300">
          <span>Совпадения</span>
          <b className="text-ink-100">{pct(scores.matches)}</b>
        </div>
        <div className="flex justify-between border-t border-white/5 pt-1.5 text-ink-300">
          <span>Цитирования</span>
          <b className="text-ink-100">{pct(scores.citations)}</b>
        </div>
      </div>
    </motion.div>
  );
}

export function DeltaCard({ before, after }: { before: number; after: number }) {
  const delta = after - before;
  const sign = delta >= 0 ? "+" : "";
  return (
    <motion.div
      className="card flex w-full flex-col items-center justify-center p-5 sm:w-44"
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
    >
      <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">
        Прирост
      </div>
      <div className="my-1 text-4xl font-extrabold text-emerald-300">
        {sign}
        <AnimatedNumber value={delta} decimals={1} />
      </div>
      <div className="text-xs text-ink-400">п.п. оригинальности</div>
    </motion.div>
  );
}
