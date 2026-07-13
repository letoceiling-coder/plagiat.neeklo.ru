// @ts-nocheck
import type { CriticReport, PlanningContext, VkrOutlineV2 } from "../shared/types/planning.types";
import { VKR_OUTLINE_TEMPLATE_V2 } from "./planning-constants";

function shortLabel(text: string, max = 60): string {
  const t = text.replace(/[«»"]/g, "").trim();
  if (t.length <= max) return t;
  return t.slice(0, max).replace(/\s+\S*$/, "");
}

export function reviseOutline(outline: VkrOutlineV2, report: CriticReport, ctx: PlanningContext): VkrOutlineV2 {
  const revised = JSON.parse(JSON.stringify(outline)) as VkrOutlineV2;
  const objectRef = ctx.card.object ?? shortLabel(ctx.topic);

  for (const issue of report.issues) {
    if (issue.code === "struct.outline.chapters.count" && revised.chapters.length !== 3) {
      revised.chapters = JSON.parse(JSON.stringify(VKR_OUTLINE_TEMPLATE_V2.chapters)) as VkrOutlineV2["chapters"];
    }
    if (issue.code === "struct.outline.sections.per_chapter") {
      const match = issue.location?.match(/chapter\.(\d)/);
      const num = match ? parseInt(match[1]!, 10) : null;
      const tpl = VKR_OUTLINE_TEMPLATE_V2.chapters.find((c) => c.number === num);
      const ch = revised.chapters.find((c) => c.number === num);
      if (tpl && ch && ch.sections.length !== 3) ch.sections = JSON.parse(JSON.stringify(tpl.sections));
    }
    if (issue.code === "research.object.in_chapter_title" && objectRef) {
      const match = issue.location?.match(/chapter\.(\d)/);
      const num = match ? parseInt(match[1]!, 10) : null;
      const ch = revised.chapters.find((c) => c.number === num);
      if (ch && !ch.title.includes("«")) {
        ch.title = `${ch.title} «${objectRef}»`.slice(0, 140);
      }
    }
  }

  revised.version = (revised.version ?? 1) + 1;
  return revised;
}
