// @ts-nocheck
import fs from "fs";
import path from "path";

const SCHEMAS_DIR = path.join(__dirname, "schemas");

export type JsonSchemaDocument = {
  $id?: string;
  type?: string;
  required?: string[];
  properties?: Record<string, unknown>;
  [key: string]: unknown;
};

const cache = new Map<string, JsonSchemaDocument>();

/** Load JSON Schema by name (e.g. "ResearchCard@1.0"). Phase 0: file-based loader only. */
export function loadJsonSchema(schemaId: string): JsonSchemaDocument {
  const cached = cache.get(schemaId);
  if (cached) return cached;

  const fileName = schemaId.replace("@", "-").toLowerCase() + ".json";
  const filePath = path.join(SCHEMAS_DIR, fileName);
  if (!fs.existsSync(filePath)) {
    throw new Error(`JSON Schema not found: ${schemaId} (${filePath})`);
  }
  const doc = JSON.parse(fs.readFileSync(filePath, "utf8")) as JsonSchemaDocument;
  cache.set(schemaId, doc);
  return doc;
}

export function listJsonSchemas(): string[] {
  if (!fs.existsSync(SCHEMAS_DIR)) return [];
  return fs
    .readdirSync(SCHEMAS_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(".json", "").replace(/-/g, "@").replace(/@(\d)/, "@$1"));
}
