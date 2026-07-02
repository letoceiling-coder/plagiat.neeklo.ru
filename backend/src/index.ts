import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { logger } from "./lib/logger";
import authRoutes from "./routes/auth.routes";
import ordersRoutes from "./routes/orders.routes";
import settingsRoutes from "./routes/settings.routes";
import usersRoutes from "./routes/users.routes";
import statsRoutes from "./routes/stats.routes";
import generateRoutes from "./routes/generate.routes";
import generateV2Routes from "./routes/generate-v2.routes";
import { scheduleCleanup } from "./services/cleanup";
import { startWorker } from "./queue/worker";
import { startGenerationWorker } from "./queue/generation-worker";
import { startGenerationV2Worker } from "./queue/generation-v2-worker";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);
// helmet с отключённой CSP: фронт обслуживается отдельно (nginx), API — JSON.
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
app.use(cors({ origin: env.corsOrigin.split(",").map((s) => s.trim()), credentials: true }));
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, ts: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/generate", generateRoutes);
app.use("/api/generate/v2", generateV2Routes);

// Глобальный обработчик ошибок (в т.ч. ошибки multer).
app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _next: express.NextFunction
  ) => {
    logger.error("Необработанная ошибка", err);
    res.status(400).json({ error: err.message || "Внутренняя ошибка" });
  }
);

app.listen(env.port, () => {
  logger.info(`API запущен на http://localhost:${env.port}`);
  scheduleCleanup();

  // Inline-воркер для удобства запуска одной командой в dev.
  // Отключить: DISABLE_INLINE_WORKER=1 (тогда запускайте `npm run dev:worker`).
  if (process.env.DISABLE_INLINE_WORKER !== "1") {
    startWorker();
    startGenerationWorker();
    startGenerationV2Worker();
    logger.info("Inline-воркеры запущены (orders + generation + generation-v2)");
  }
});
