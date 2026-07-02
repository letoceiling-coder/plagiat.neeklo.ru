import type { ConnectionOptions } from "bullmq";
import { env } from "../config/env";

/*
 * Опции подключения для BullMQ. Передаём именно объект опций (а не экземпляр
 * ioredis), чтобы BullMQ создал клиент своей внутренней версией ioredis —
 * это исключает конфликт типов между разными копиями ioredis.
 * BullMQ требует maxRetriesPerRequest: null.
 */
export function redisConnection(): ConnectionOptions {
  const u = new URL(env.redisUrl);
  return {
    host: u.hostname || "localhost",
    port: Number(u.port || 6379),
    username: u.username || undefined,
    password: u.password || undefined,
    maxRetriesPerRequest: null,
  };
}
