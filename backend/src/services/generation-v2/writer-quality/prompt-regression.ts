// @ts-nocheck
import { WRITER_MVP_PROMPT_VERSION } from "../writer-mvp/writer-mvp.constants";

const BASELINE_PROMPT = WRITER_MVP_PROMPT_VERSION;

export function checkPromptRegression(current = WRITER_MVP_PROMPT_VERSION): {
  ok: boolean;
  baseline: string;
  current: string;
  message: string;
} {
  const ok = current === BASELINE_PROMPT;
  return {
    ok,
    baseline: BASELINE_PROMPT,
    current,
    message: ok ? "Prompt version matches baseline" : "Prompt version drift detected",
  };
}
