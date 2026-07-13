// @ts-nocheck
import type { WriterState, WriterStateMachineDefinition, WriterEventName } from "../shared/types/writer-platform.types";
import { WRITER_PLATFORM_PHASE } from "./writer-platform.constants";

const TRANSITIONS: Array<{ from: WriterState; to: WriterState; event?: WriterEventName }> = [
  { from: "Idle", to: "Preparing", event: "WriterStarted" },
  { from: "Preparing", to: "Running", event: "WriterStarted" },
  { from: "Running", to: "Review", event: "ReviewStarted" },
  { from: "Review", to: "Validation", event: "ValidationStarted" },
  { from: "Validation", to: "Approved", event: "QualityPassed" },
  { from: "Validation", to: "Rejected", event: "QualityFailed" },
  { from: "Rejected", to: "Revision", event: "RetryRequested" },
  { from: "Revision", to: "Retry", event: "RetryRequested" },
  { from: "Retry", to: "Running", event: "RetryFinished" },
  { from: "Running", to: "Failed", event: "WriterFailed" },
  { from: "Preparing", to: "Failed", event: "WriterFailed" },
  { from: "Review", to: "Failed", event: "WriterFailed" },
  { from: "Idle", to: "Cancelled" },
  { from: "Preparing", to: "Cancelled" },
  { from: "Running", to: "Cancelled" },
  { from: "Review", to: "Cancelled" },
  { from: "Revision", to: "Cancelled" },
  { from: "Retry", to: "Cancelled" },
  { from: "Running", to: "Approved", event: "WriterCompleted" },
  { from: "Review", to: "Approved", event: "ReviewCompleted" },
];

export const WRITER_STATE_MACHINE: WriterStateMachineDefinition = {
  states: [
    "Idle",
    "Preparing",
    "Running",
    "Review",
    "Revision",
    "Validation",
    "Approved",
    "Rejected",
    "Retry",
    "Failed",
    "Cancelled",
  ],
  transitions: TRANSITIONS,
  initial: "Idle",
  terminal: ["Approved", "Failed", "Cancelled"],
  phase: WRITER_PLATFORM_PHASE,
};

export function canWriterTransition(from: WriterState, to: WriterState): boolean {
  return TRANSITIONS.some((t) => t.from === from && t.to === to);
}

export function transitionWriterState(from: WriterState, to: WriterState): WriterState {
  if (!canWriterTransition(from, to)) {
    throw new Error(`Invalid writer transition ${from} -> ${to}`);
  }
  return to;
}

export function isTerminalWriterState(state: WriterState): boolean {
  return WRITER_STATE_MACHINE.terminal.includes(state);
}
