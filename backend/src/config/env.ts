import dotenv from "dotenv";
import path from "path";

dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

function str(key: string, fallback = ""): string {
  return process.env[key] ?? fallback;
}

function num(key: string, fallback: number): number {
  const v = process.env[key];
  if (v === undefined || v === "") return fallback;
  const n = Number(v);
  return Number.isNaN(n) ? fallback : n;
}

function bool(key: string, fallback = false): boolean {
  const v = (process.env[key] ?? "").toLowerCase();
  if (v === "1" || v === "true" || v === "yes") return true;
  if (v === "0" || v === "false" || v === "no") return false;
  return fallback;
}

export const env = {
  databaseUrl: str("DATABASE_URL"),
  redisUrl: str("REDIS_URL", "redis://localhost:6379"),
  port: num("PORT", 4000),
  corsOrigin: str("CORS_ORIGIN", "http://localhost:5173"),
  publicBaseUrl: str("PUBLIC_BASE_URL", "http://localhost:4000"),

  jwtSecret: str("JWT_SECRET", "dev-secret-change-me"),
  jwtExpiresIn: str("JWT_EXPIRES_IN", "24h"),
  /** Временно отключить JWT (гостевой доступ от имени admin). AUTH_DISABLED=1 */
  authDisabled: bool("AUTH_DISABLED"),
  cryptoKey: str(
    "CRYPTO_KEY",
    "0000000000000000000000000000000000000000000000000000000000000000"
  ),

  adminEmail: str("ADMIN_EMAIL", "admin@local"),
  adminPassword: str("ADMIN_PASSWORD", "admin123"),
  adminName: str("ADMIN_NAME", "Администратор"),

  openrouterApiKey: str("OPENROUTER_API_KEY"),
  openrouterModel: str("OPENROUTER_MODEL", "deepseek/deepseek-chat"),
  openrouterBaseUrl: str("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1"),

  aiProvider: str("AI_PROVIDER", "real") as "mock" | "real",

  storageDir: str("STORAGE_DIR", "./storage"),
  fileTtlDays: num("FILE_TTL_DAYS", 30),

  /** Генерация ВКР — только недорогие модели через OpenRouter */
  genModelClassify: str("GEN_MODEL_CLASSIFY", "google/gemini-2.5-flash"),
  genModelPlan: str("GEN_MODEL_PLAN", "deepseek/deepseek-chat"),
  genModelWrite: str("GEN_MODEL_WRITE", "deepseek/deepseek-chat"),
  genModelAudit: str("GEN_MODEL_AUDIT", "deepseek/deepseek-chat"),
  neekloParserUrl: str("NEEKLO_PARSER_URL", "https://api.neeklo.ru/parser"),
  neekloParserKey: str("NEEKLO_PARSER_KEY"),
  genMinSources: num("GEN_MIN_SOURCES", 40),
  genHardMinSources: num("GEN_HARD_MIN_SOURCES", 8),
  genSourceYearMin: num("GEN_SOURCE_YEAR_MIN", 2023),
  genSourceYearMax: num("GEN_SOURCE_YEAR_MAX", 2026),
  genMaxRetries: num("GEN_MAX_RETRIES", 2),
  genWorkerConcurrency: num("GEN_WORKER_CONCURRENCY", 1),
  genStartRateLimit: num("GEN_START_RATE_LIMIT", 30),
  genMockMode: bool("GEN_MOCK_MODE"),
  genV2WorkerConcurrency: num("GEN_V2_WORKER_CONCURRENCY", 1),

  /** Writer Phase 3B — production Claude via OpenRouter */
  writerClaudeModel: str("WRITER_CLAUDE_MODEL", "anthropic/claude-3.5-sonnet"),
  writerAdapterMode: str("WRITER_ADAPTER_MODE", "production") as "production" | "stub",
};

export type Env = typeof env;
