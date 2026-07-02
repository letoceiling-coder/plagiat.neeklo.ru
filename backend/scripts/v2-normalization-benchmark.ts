/**
 * Phase 1C.2 normalization benchmark (in-memory).
 */
import { runNormalizationBenchmarkSample } from "../src/services/generation-v2/knowledge/normalization/normalization-pipeline";

const metrics = runNormalizationBenchmarkSample();

console.log("--- Phase 1C.2 Normalization Benchmark ---");
console.log("Merged claims:", metrics.mergedClaims);
console.log("Canonical entities:", metrics.canonicalEntities);
console.log("Aliases:", metrics.aliases);
console.log("Contradictions:", metrics.contradictions);
console.log("Duplicate knowledge pairs:", metrics.duplicateKnowledge);
console.log("Graph nodes:", metrics.graphNodes);
console.log("Graph edges:", metrics.graphEdges);
console.log("Valid:", metrics.valid);
console.log("Duration ms:", metrics.durationMs);
