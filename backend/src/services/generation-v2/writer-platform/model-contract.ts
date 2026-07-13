// @ts-nocheck
import type { WriterModelProviderContract } from "../shared/types/writer-platform.types";
import { WRITER_PLATFORM_PHASE } from "./writer-platform.constants";

/** Model provider interfaces — contracts only, no LLM implementations. */

export interface WriterModelProvider {
  readonly slot: "writer";
  acquire(): Promise<{ providerId: string }>;
  release(): void;
  /** @deprecated Phase 2E — must not invoke generate */
  generate?(): never;
}

export interface ReviewerModelProvider {
  readonly slot: "reviewer";
  acquire(): Promise<{ providerId: string }>;
  release(): void;
}

export interface FactModelProvider {
  readonly slot: "fact";
  acquire(): Promise<{ providerId: string }>;
  release(): void;
}

export interface EditorModelProvider {
  readonly slot: "editor";
  acquire(): Promise<{ providerId: string }>;
  release(): void;
}

export interface HumanizerProvider {
  readonly slot: "humanizer";
  acquire(): Promise<{ providerId: string }>;
  release(): void;
}

export const MODEL_PROVIDER_CONTRACTS: WriterModelProviderContract[] = [
  { providerId: "contract-writer", slot: "writer", interface: "WriterModelProvider", implemented: false, phase: WRITER_PLATFORM_PHASE },
  { providerId: "contract-reviewer", slot: "reviewer", interface: "ReviewerModelProvider", implemented: false, phase: WRITER_PLATFORM_PHASE },
  { providerId: "contract-fact", slot: "fact", interface: "FactModelProvider", implemented: false, phase: WRITER_PLATFORM_PHASE },
  { providerId: "contract-editor", slot: "editor", interface: "EditorModelProvider", implemented: false, phase: WRITER_PLATFORM_PHASE },
  { providerId: "contract-humanizer", slot: "humanizer", interface: "HumanizerProvider", implemented: false, phase: WRITER_PLATFORM_PHASE },
];
