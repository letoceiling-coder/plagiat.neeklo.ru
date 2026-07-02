import { startWorker } from "./queue/worker";
import { startGenerationWorker } from "./queue/generation-worker";
import { startGenerationV2Worker } from "./queue/generation-v2-worker";
import { logger } from "./lib/logger";

startWorker();
startGenerationWorker();
startGenerationV2Worker();
logger.info("Workers запущены: orders + generation + generation-v2");
