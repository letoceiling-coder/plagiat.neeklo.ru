// @ts-nocheck
import { logger } from "../../../../lib/logger";
import type { GenerationV2Logger } from "../logging/logging.interface";

export const generationV2Logger: GenerationV2Logger = {
  debug: (message, meta) => logger.debug(`[gen-v2] ${message}`, meta),
  info: (message, meta) => logger.info(`[gen-v2] ${message}`, meta),
  warn: (message, meta) => logger.warn(`[gen-v2] ${message}`, meta),
  error: (message, err, meta) => logger.error(`[gen-v2] ${message}`, err ?? meta),
};
