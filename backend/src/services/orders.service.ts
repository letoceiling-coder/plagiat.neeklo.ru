import prisma from "../lib/prisma";
import { storage, orderKey } from "../services/storage";
import { enqueueOrder } from "../queue/queue";
import { env } from "../config/env";
import type { ProcessMode } from "@prisma/client";

export interface CreateOrderInput {
  buffer: Buffer;
  fileName: string;
  fileType: string;
  fileSize: number;
  mode: ProcessMode;
  userId?: string | null;
  source?: "web" | "telegram";
  tgChatId?: string | null;
}

/* Создаёт заказ, сохраняет файл и ставит его в очередь обработки. */
export async function createOrder(input: CreateOrderInput): Promise<{ id: string }> {
  const order = await prisma.order.create({
    data: {
      userId: input.userId ?? null,
      fileName: input.fileName,
      fileUrl: "",
      fileType: input.fileType,
      fileSize: input.fileSize,
      mode: input.mode,
      status: "queued",
      source: input.source ?? "web",
      tgChatId: input.tgChatId ?? null,
      expiresAt: new Date(Date.now() + env.fileTtlDays * 24 * 3600 * 1000),
    },
  });

  const key = orderKey(order.id, input.fileName);
  await storage.save(input.buffer, key);
  await prisma.order.update({ where: { id: order.id }, data: { fileUrl: key } });

  await enqueueOrder(order.id);
  return { id: order.id };
}
