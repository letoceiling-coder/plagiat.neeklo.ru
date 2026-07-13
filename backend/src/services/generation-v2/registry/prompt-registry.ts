// @ts-nocheck
import fs from "fs";
import path from "path";
import type { LlmMessage } from "../adapters/llm.adapter";

export interface PromptDefinition {
  id: string;
  version: string;
  messages: { role: "system" | "user" | "assistant"; template: string }[];
}

const PROMPTS_ROOT = path.join(__dirname, "..", "prompts");

export class PromptRegistry {
  private prompts = new Map<string, PromptDefinition>();

  register(prompt: PromptDefinition): void {
    this.prompts.set(`${prompt.id}@${prompt.version}`, prompt);
  }

  loadFromDisk(): void {
    const registryPath = path.join(PROMPTS_ROOT, "registry.yaml");
    if (!fs.existsSync(registryPath)) return;
    const lines = fs.readFileSync(registryPath, "utf8").split("\n");
    for (const line of lines) {
      const m = line.match(/^\s*-\s*id:\s*(\S+)\s+version:\s*(\S+)\s+file:\s*(\S+)/);
      if (!m) continue;
      const [, id, version, file] = m;
      const filePath = path.join(PROMPTS_ROOT, file);
      if (!fs.existsSync(filePath)) continue;
      const raw = fs.readFileSync(filePath, "utf8");
      const parts = raw.split(/^---$/m).map((s) => s.trim()).filter(Boolean);
      const messages: PromptDefinition["messages"] = [];
      for (const part of parts) {
        const roleMatch = part.match(/^role:\s*(system|user|assistant)/m);
        const body = part.replace(/^role:\s*(system|user|assistant)\s*/m, "").trim();
        if (roleMatch) messages.push({ role: roleMatch[1] as "system", template: body });
      }
      if (messages.length) this.register({ id, version, messages });
    }
  }

  get(promptId: string, version: string): PromptDefinition | undefined {
    return this.prompts.get(`${promptId}@${version}`);
  }

  render(promptId: string, version: string, variables: Record<string, string>): LlmMessage[] {
    const def = this.get(promptId, version);
    if (!def) throw new Error(`Prompt not found: ${promptId}@${version}`);
    return def.messages.map((m) => ({
      role: m.role,
      content: m.template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => variables[key] ?? ""),
    }));
  }

  list(): PromptDefinition[] {
    return [...this.prompts.values()];
  }
}

export const promptRegistry = new PromptRegistry();
