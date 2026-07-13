// @ts-nocheck
import type { DocBlock } from "../../extract";
import { generateDocx } from "../../docxgen";
import type { AssembledChapter, PipelineDocument } from "../shared/types/pipeline.types";
import { storage } from "../adapters/storage.adapter";
import path from "path";

function paragraphsFromText(text: string, type: "heading" | "paragraph" = "paragraph"): DocBlock[] {
  const blocks: DocBlock[] = [];
  for (const part of text.split(/\n\n+/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (type === "heading" && trimmed.length < 120 && !trimmed.includes(".")) {
      blocks.push({ type: "heading", level: 1, text: trimmed });
    } else {
      blocks.push({ type: "paragraph", text: trimmed });
    }
  }
  return blocks;
}

export function buildDocxBlocks(doc: PipelineDocument): DocBlock[] {
  const blocks: DocBlock[] = [];

  blocks.push({ type: "heading", level: 1, text: doc.title });
  blocks.push({ type: "paragraph", text: "" });

  for (const line of doc.toc.split("\n")) {
    if (line.trim()) blocks.push({ type: "paragraph", text: line.trim() });
  }
  blocks.push({ type: "paragraph", text: "" });

  for (const ch of doc.chapters) {
    blocks.push({ type: "heading", level: 1, text: `Глава ${ch.chapterNum}. ${ch.title}` });
    for (const sec of ch.sections) {
      blocks.push({ type: "heading", level: 2, text: sec.title });
      blocks.push(...paragraphsFromText(sec.text));
    }
  }

  blocks.push({ type: "heading", level: 1, text: "Список использованных источников" });
  blocks.push(...paragraphsFromText(doc.references.replace(/^Список использованных источников\s*/i, "")));

  return blocks;
}

export async function assembleDocxBuffer(doc: PipelineDocument): Promise<Buffer> {
  const blocks = buildDocxBlocks(doc);
  return generateDocx(blocks, { title: doc.title, author: doc.metadata.author });
}

export async function exportDocxToStorage(
  projectId: string,
  doc: PipelineDocument
): Promise<{ key: string; url: string; sizeBytes: number }> {
  const buffer = await assembleDocxBuffer(doc);
  const safeTopic = doc.topic.replace(/[^\w.\-а-яёА-ЯЁ ]+/gi, "_").trim().slice(0, 60) || "vkr";
  const key = path.posix.join("generation-v2", projectId, `${safeTopic}.docx`);
  await storage.save(buffer, key);
  return {
    key,
    url: storage.publicUrl(key),
    sizeBytes: buffer.length,
  };
}
