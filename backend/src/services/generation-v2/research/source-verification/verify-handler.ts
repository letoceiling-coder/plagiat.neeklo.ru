// @ts-nocheck
import prisma from "../../../../lib/prisma";
import { logger } from "../../../../lib/logger";
import { generationV2EventRepo, generationV2ProjectRepo } from "../../shared/repositories/prisma.repositories";
import type {
  DiscoveryCandidateInput,
  VerificationListResponse,
  VerificationReport,
  VerifiedSourceItem,
} from "../../shared/types/verification.types";
import type { ResearchMemory } from "../../shared/types/research.types";
import { VERIFY_BATCH_SIZE } from "./verification-constants";
import { verifySingleSource } from "./verify-source";

function toCandidate(row: {
  id: string;
  projectId: string;
  title: string;
  authors: string[];
  year: number | null;
  publisher: string | null;
  url: string | null;
  externalId: string | null;
  provider: string;
  sourceType: string;
  parsedExcerpt: string | null;
  scoresJson: unknown;
  metadata: unknown;
}): DiscoveryCandidateInput {
  return {
    id: row.id,
    projectId: row.projectId,
    title: row.title,
    authors: row.authors,
    year: row.year,
    publisher: row.publisher,
    url: row.url,
    externalId: row.externalId,
    provider: row.provider,
    sourceType: row.sourceType,
    parsedExcerpt: row.parsedExcerpt,
    scoresJson: row.scoresJson,
    metadata: row.metadata,
  };
}

function buildReport(
  items: Array<{ verification: string; verificationV2: unknown; durationMs?: number }>,
  durationMs: number
): VerificationReport {
  const verified = items.filter((i) => i.verification === "verified").length;
  const rejected = items.filter((i) => i.verification === "rejected").length;
  const pending = items.filter((i) => i.verification === "pending").length;
  const scores = items
    .map((i) => (i.verificationV2 as { sourceScore?: number } | null)?.sourceScore)
    .filter((n): n is number => typeof n === "number");
  const avgSourceScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  const avgVerificationMs =
    items.length && durationMs > 0 ? Math.round(durationMs / Math.max(1, items.length - pending)) : 0;
  const successRate = items.length ? verified / items.length : 0;

  return {
    total: items.length,
    verified,
    rejected,
    pending,
    avgSourceScore,
    avgVerificationMs,
    successRate,
    durationMs,
  };
}

export async function runSourceVerificationPhase1B2(projectId: string): Promise<VerificationReport> {
  const project = await prisma.generationV2Project.findUnique({ where: { id: projectId } });
  if (!project) throw new Error(`Project not found: ${projectId}`);

  await generationV2EventRepo.append(projectId, "SourceVerificationStarted", {});
  await generationV2ProjectRepo.updateStatus(projectId, "researching", 94);

  const pending = await prisma.generationV2Source.findMany({
    where: { projectId, verification: "pending" },
    orderBy: { createdAt: "asc" },
  });

  const ctx = { topic: project.topic, domain: project.domain ?? "general" };
  const started = Date.now();
  let totalVerifyMs = 0;

  for (let i = 0; i < pending.length; i += VERIFY_BATCH_SIZE) {
    const batch = pending.slice(i, i + VERIFY_BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async (row) => {
        const result = await verifySingleSource(toCandidate(row), ctx);
        totalVerifyMs += result.durationMs;
        return { row, result };
      })
    );

    for (const { row, result } of results) {
      const prevScores = (row.scoresJson ?? {}) as Record<string, unknown>;
      await prisma.generationV2Source.update({
        where: { id: row.id },
        data: {
          verification: result.verification.status,
          verificationV2: result.verification as object,
          parsedExcerpt: result.parsedExcerpt ?? row.parsedExcerpt,
          verifiedAt: new Date(),
          scoresJson: {
            ...prevScores,
            sourceScore: result.verification.sourceScore,
            verificationScore: result.verification.verificationScore,
            publisherScore: result.verification.publisherScore,
            authorScore: result.verification.authorScore,
            journalScore: result.verification.journalScore,
            doiConfidence: result.verification.doiConfidence,
            finalSourceScore: result.verification.sourceScore,
          },
        },
      });
    }
  }

  const durationMs = Date.now() - started;
  const all = await prisma.generationV2Source.findMany({ where: { projectId } });
  const report = buildReport(
    all.map((s) => ({
      verification: s.verification,
      verificationV2: s.verificationV2,
    })),
    durationMs
  );

  const rc = await prisma.generationV2ResearchCard.findUnique({ where: { projectId } });
  const memory = (rc?.researchMemoryJson ?? {}) as ResearchMemory;
  await prisma.generationV2ResearchCard.update({
    where: { projectId },
    data: {
      researchMemoryJson: {
        ...memory,
        sourceVerificationReport: report,
        sourceVerificationAvgMs: report.avgVerificationMs,
      } as object,
    },
  });

  await generationV2EventRepo.append(projectId, "SourcesVerified", {
    verified: report.verified,
    rejected: report.rejected,
    avgSourceScore: report.avgSourceScore,
    successRate: report.successRate,
    durationMs: report.durationMs,
    avgVerificationMs: report.avgVerificationMs,
  });

  logger.info(
    `[gen-v2] verification 1B.2 project=${projectId} verified=${report.verified}/${report.total} avgScore=${report.avgSourceScore} ms=${durationMs}`
  );

  return report;
}

export async function getVerificationListResponse(projectId: string): Promise<VerificationListResponse> {
  const project = await prisma.generationV2Project.findUnique({ where: { id: projectId } });
  if (!project) throw new Error("Project not found");

  const rows = await prisma.generationV2Source.findMany({
    where: { projectId },
    orderBy: [{ userPinned: "desc" }, { createdAt: "asc" }],
  });

  const pendingCount = rows.filter((r) => r.verification === "pending").length;
  let status: VerificationListResponse["status"] = "ready";
  if (pendingCount > 0 && project.status === "researching") status = "verifying";
  else if (pendingCount === rows.length && rows.length > 0) status = "pending";

  const rc = await prisma.generationV2ResearchCard.findUnique({ where: { projectId } });
  const memory = rc?.researchMemoryJson as ResearchMemory | null;
  const storedReport = memory?.sourceVerificationReport as VerificationReport | undefined;

  const items: VerifiedSourceItem[] = rows.map((s) => {
    const scores = (s.scoresJson ?? {}) as Record<string, number>;
    return {
      id: s.id,
      title: s.title,
      authors: s.authors,
      year: s.year,
      publisher: s.publisher,
      url: s.url,
      provider: s.provider,
      verification: s.verification,
      userExcluded: s.userExcluded,
      userPinned: s.userPinned,
      userMandatory: s.userMandatory,
      discoveryScore: scores.discoveryScore ?? 0,
      verificationV2: (s.verificationV2 as VerifiedSourceItem["verificationV2"]) ?? null,
      verifiedAt: s.verifiedAt?.toISOString() ?? null,
    };
  });

  items.sort((a, b) => {
    const sa = a.verificationV2?.sourceScore ?? 0;
    const sb = b.verificationV2?.sourceScore ?? 0;
    return sb - sa;
  });

  const report =
    storedReport ??
    (rows.some((r) => r.verification !== "pending")
      ? buildReport(
          rows.map((r) => ({ verification: r.verification, verificationV2: r.verificationV2 })),
          0
        )
      : null);

  return { items, status, report };
}

export async function patchSourceUserFlags(
  projectId: string,
  sourceId: string,
  flags: { userExcluded?: boolean; userPinned?: boolean; userMandatory?: boolean }
): Promise<VerifiedSourceItem> {
  const row = await prisma.generationV2Source.findFirst({ where: { id: sourceId, projectId } });
  if (!row) throw new Error("Source not found");

  const updated = await prisma.generationV2Source.update({
    where: { id: sourceId },
    data: {
      userExcluded: flags.userExcluded ?? row.userExcluded,
      userPinned: flags.userPinned ?? row.userPinned,
      userMandatory: flags.userMandatory ?? row.userMandatory,
    },
  });

  const scores = (updated.scoresJson ?? {}) as Record<string, number>;
  return {
    id: updated.id,
    title: updated.title,
    authors: updated.authors,
    year: updated.year,
    publisher: updated.publisher,
    url: updated.url,
    provider: updated.provider,
    verification: updated.verification,
    userExcluded: updated.userExcluded,
    userPinned: updated.userPinned,
    userMandatory: updated.userMandatory,
    discoveryScore: scores.discoveryScore ?? 0,
    verificationV2: (updated.verificationV2 as VerifiedSourceItem["verificationV2"]) ?? null,
    verifiedAt: updated.verifiedAt?.toISOString() ?? null,
  };
}
