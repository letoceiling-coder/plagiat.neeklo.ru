/**
 * Phase 1C.3 evidence packs benchmark (in-memory).
 */
import { runEvidencePackBenchmarkSample } from "../src/services/generation-v2/knowledge/evidence-packs/evidence-pack-benchmark";

const stats = runEvidencePackBenchmarkSample();

console.log("--- Phase 1C.3 Evidence Packs Benchmark ---");
console.log("Evidence packs:", stats.packCount);
console.log("  topic:", stats.topicPacks);
console.log("  chapter:", stats.chapterPacks);
console.log("  source:", stats.sourcePacks);
console.log("Coverage:", stats.coverage);
console.log("Missing knowledge items:", stats.missingKnowledge.length);
console.log("Avg confidence:", stats.avgConfidence);
console.log("Knowledge completeness:", stats.knowledgeCompleteness);
console.log("Duration ms:", stats.durationMs);
