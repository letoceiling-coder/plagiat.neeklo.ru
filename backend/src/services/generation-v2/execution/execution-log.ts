// @ts-nocheck
import type { ExecutionLogEntry } from "../shared/types/execution.types";
import { MAX_EXECUTION_LOGS } from "./execution-constants";

let seq = 0;

export function createLogEntry(partial: Omit<ExecutionLogEntry, "id" | "at">): ExecutionLogEntry {
  seq += 1;
  return {
    id: `elog-${Date.now()}-${seq}`,
    at: new Date().toISOString(),
    ...partial,
  };
}

export class ExecutionLog {
  constructor(private entries: ExecutionLogEntry[] = []) {}

  append(partial: Omit<ExecutionLogEntry, "id" | "at">): ExecutionLogEntry {
    const entry = createLogEntry(partial);
    this.entries.push(entry);
    if (this.entries.length > MAX_EXECUTION_LOGS) {
      this.entries = this.entries.slice(-MAX_EXECUTION_LOGS);
    }
    return entry;
  }

  list(limit = 200): ExecutionLogEntry[] {
    return this.entries.slice(-limit);
  }

  toArray(): ExecutionLogEntry[] {
    return [...this.entries];
  }

  static fromArray(entries: ExecutionLogEntry[]): ExecutionLog {
    return new ExecutionLog(entries);
  }
}
