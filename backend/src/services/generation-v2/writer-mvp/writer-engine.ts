// @ts-nocheck
import type {
  WriterMvpMetrics,
  WriterMvpRunResult,
  WriterOrchestratorHandoff,
} from "../shared/types/writer-mvp.types";
import type { WriterMvpLoadContext } from "../shared/types/writer-mvp.types";
import { buildLLMRequest } from "../llm-runtime/request-builder";
import { stubClaudeWriterAdapter } from "./claude-provider-adapter";
import { buildWriterInputFromTask } from "./writer-input-builder";
import { validateWriterJsonPayload } from "./writer-json-validator";
import { buildWriterMvpOutput, createWriterMvpArtifact } from "./writer-artifact";
import { WRITER_MVP_MODEL, WRITER_MVP_PHASE } from "./writer-mvp.constants";

export function createEmptyWriterMvpMetrics(): WriterMvpMetrics {
  return {
    runs: 0,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalElapsedMs: 0,
    avgElapsedMs: 0,
    lastRunAt: null,
    lastSectionId: null,
    model: WRITER_MVP_MODEL,
    phase: WRITER_MVP_PHASE,
  };
}

export function accumulateMetrics(prev: WriterMvpMetrics, output: WriterMvpRunResult["output"]): WriterMvpMetrics {
  const runs = prev.runs + 1;
  const totalElapsedMs = prev.totalElapsedMs + output.elapsedTime;
  return {
    runs,
    totalInputTokens: prev.totalInputTokens + output.tokenUsage.input,
    totalOutputTokens: prev.totalOutputTokens + output.tokenUsage.output,
    totalElapsedMs,
    avgElapsedMs: Math.round(totalElapsedMs / runs),
    lastRunAt: new Date().toISOString(),
    lastSectionId: output.sectionId,
    model: WRITER_MVP_MODEL,
    phase: WRITER_MVP_PHASE,
  };
}

export async function runWriterMvp(ctx: WriterMvpLoadContext): Promise<WriterMvpRunResult> {
  const started = Date.now();
  const writerInput = buildWriterInputFromTask(ctx.projectId, ctx.generationTask, ctx.writingPackage);

  const llmRequest = buildLLMRequest({
    writerInput,
    generationTask: ctx.generationTask,
    writingPackage: ctx.writingPackage,
    modelId: WRITER_MVP_MODEL,
  });

  const adapterResult = await stubClaudeWriterAdapter.execute(
    llmRequest,
    writerInput,
    ctx.writingPackage
  );

  const validation = validateWriterJsonPayload(adapterResult.json);
  if (!validation.ok || !validation.payload) {
    throw new Error(`Writer JSON validation failed: ${validation.errors.join("; ")}`);
  }

  if (validation.payload.sectionId !== writerInput.sectionId) {
    throw new Error("sectionId mismatch in writer response");
  }

  const artifact = createWriterMvpArtifact(validation.payload, writerInput, WRITER_MVP_MODEL);
  const tokenUsage = {
    input: adapterResult.runtimeUsage.inputTokens,
    output: adapterResult.runtimeUsage.outputTokens,
    total: adapterResult.runtimeUsage.totalTokens,
  };

  const output = buildWriterMvpOutput(
    validation.payload,
    writerInput,
    ctx.writingPackage,
    artifact.id,
    tokenUsage,
    Date.now() - started,
    WRITER_MVP_MODEL
  );

  const orchestrator: WriterOrchestratorHandoff = {
    taskId: output.taskId,
    artifactId: output.artifactId,
    sectionId: output.sectionId,
    ok: true,
    wordCount: output.wordCount,
    elapsedTime: output.elapsedTime,
  };

  return {
    ok: true,
    input: writerInput,
    output,
    artifact,
    orchestrator,
    phase: WRITER_MVP_PHASE,
  };
}
