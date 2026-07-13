// @ts-nocheck
import fs from "fs";
import path from "path";
import { promptRegistry, type PromptDefinition } from "../registry/prompt-registry";

const PROMPTS_ROOT = path.join(__dirname, "..", "prompts");

function parsePromptFile(file: string): PromptDefinition["messages"] {
  const raw = fs.readFileSync(path.join(PROMPTS_ROOT, file), "utf8");
  const parts = raw.split(/^---$/m).map((s) => s.trim()).filter(Boolean);
  const messages: PromptDefinition["messages"] = [];
  for (const part of parts) {
    const roleMatch = part.match(/^role:\s*(system|user|assistant)/m);
    const body = part.replace(/^role:\s*(system|user|assistant)\s*/m, "").trim();
    if (roleMatch) messages.push({ role: roleMatch[1] as "system", template: body });
  }
  return messages;
}

const PROMPT_FILES: { id: string; version: string; file: string }[] = [
  { id: "research.taxonomy.system", version: "1.0.0", file: "research/taxonomy.system.v1.0.0.txt" },
  { id: "research.card.system", version: "1.0.0", file: "research/card.system.v1.0.0.txt" },
  { id: "research.card.validator", version: "1.0.0", file: "research/card.validator.v1.0.0.txt" },
  { id: "research.ontology.system", version: "1.0.0", file: "research/ontology.system.v1.0.0.txt" },
  { id: "research.concept.system", version: "1.0.0", file: "research/concept.system.v1.0.0.txt" },
  { id: "research.search_graph.system", version: "1.0.0", file: "research/search_graph.system.v1.0.0.txt" },
  { id: "research.search_plan.system", version: "1.0.0", file: "research/search_plan.system.v1.0.0.txt" },
];

let bootstrapped = false;

export function bootstrapPrompts(): void {
  if (bootstrapped) return;
  for (const entry of PROMPT_FILES) {
    promptRegistry.register({
      id: entry.id,
      version: entry.version,
      messages: parsePromptFile(entry.file),
    });
  }
  bootstrapped = true;
}
