// @ts-nocheck
import type { JsonSchemaDocument } from "./schema-loader";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Phase 0 validation layer — structural checks only.
 * Full JSON Schema validation deferred to Phase 1 (ajv integration).
 */
export function validateAgainstSchema(
  data: unknown,
  schema: JsonSchemaDocument
): ValidationResult {
  const errors: string[] = [];
  if (schema.type === "object" && typeof data === "object" && data !== null) {
    const obj = data as Record<string, unknown>;
    for (const key of schema.required ?? []) {
      if (!(key in obj)) errors.push(`Missing required field: ${key}`);
    }
  } else if (schema.type === "object") {
    errors.push("Expected object");
  }
  return { valid: errors.length === 0, errors };
}

/** TODO(Phase 1): integrate ajv for full JSON Schema validation. */
export function validatePayload(schemaId: string, _data: unknown): ValidationResult {
  return { valid: true, errors: [] };
}
