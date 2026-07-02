/**
 * Phase 3A Writer MVP benchmark (in-memory).
 */
import { runWritingBenchmarkSample } from "./v2-writing-benchmark";
import { runGenerationIntelligenceBenchmarkSample } from "./v2-generation-intelligence-benchmark";
import { runWriterMvp } from "../src/services/generation-v2/writer-mvp/writer-engine";
import { pickSectionTask, findWritingPackageForTask } from "../src/services/generation-v2/writer-mvp/writer-input-builder";

export async function runWriterMvpBenchmarkSample() {
  const writing = runWritingBenchmarkSample();
  const gen = runGenerationIntelligenceBenchmarkSample();
  const task = pickSectionTask(gen.tasks);
  const writingPackage = findWritingPackageForTask(task, writing.chapterPackages);

  return runWriterMvp({
    projectId: "bench",
    topic: "Цифровая трансформация",
    taskId: task.id,
    generationTask: task,
    writingPackage,
  });
}

if (require.main === module) {
  runWriterMvpBenchmarkSample()
    .then((r) => {
      console.log("--- Phase 3A Writer MVP Benchmark ---");
      console.log("Section:", r.output.sectionTitle);
      console.log("Section ID:", r.output.sectionId);
      console.log("Word count:", r.output.wordCount);
      console.log("Quality stub:", r.output.qualityStub);
      console.log("Tokens:", r.output.tokenUsage);
      console.log("Elapsed ms:", r.output.elapsedTime);
      console.log("Model:", r.output.model);
      console.log("Artifact:", r.output.artifactId);
      console.log("Orchestrator handoff:", r.orchestrator);
      console.log("\n--- WriterInput (sample) ---");
      console.log(JSON.stringify(r.input, null, 2));
      console.log("\n--- WriterOutput (sample) ---");
      console.log(JSON.stringify(r.output, null, 2));
      console.log("\n--- Generated text preview ---");
      console.log(r.output.generatedText.slice(0, 200) + "...");
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
