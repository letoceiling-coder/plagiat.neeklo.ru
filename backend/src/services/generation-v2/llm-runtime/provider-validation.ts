// @ts-nocheck
import type { ProviderValidationReport } from "../shared/types/llm-runtime.types";
import { providerRegistry } from "./provider-registry";
import { modelRegistry } from "./model-registry";
import { capabilityRegistry } from "./capability-registry";

export function validateProviderPlatform(): ProviderValidationReport {
  const errors: ProviderValidationReport["errors"] = [];
  const warnings: ProviderValidationReport["warnings"] = [];

  if (providerRegistry.list().length < 4) {
    warnings.push({ code: "PROVIDER_COUNT", message: "Expected 4 stub providers", severity: "warning" });
  }

  for (const m of modelRegistry.list()) {
    if (m.status !== "stub") {
      warnings.push({ code: "NON_STUB_MODEL", message: `Model ${m.id} not stub`, severity: "warning" });
    }
  }

  const caps = capabilityRegistry.list();
  if (!caps.find((c) => c.id === "writing")) {
    errors.push({ code: "MISSING_CAPABILITY", message: "Writing capability missing", severity: "error" });
  }

  return { ok: errors.length === 0, errors, warnings, checkedAt: new Date().toISOString() };
}
