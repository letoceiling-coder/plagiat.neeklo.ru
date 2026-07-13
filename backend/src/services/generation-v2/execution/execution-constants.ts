// @ts-nocheck
export const WORKER_POOL_SIZE = 3;
export const STUB_DELAY_MIN_MS = 40;
export const STUB_DELAY_MAX_MS = 120;
export const MAX_EXECUTION_LOGS = 500;
export const EXECUTION_PHASE = "2D" as const;

export const TERMINAL_TASK_STATES = new Set([
  "Completed",
  "Merged",
  "Finished",
  "Cancelled",
]);

export const ACTIVE_TASK_STATES = new Set(["Running", "Retrying"]);
