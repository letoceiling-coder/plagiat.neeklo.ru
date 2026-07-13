import fs from "fs";
import path from "path";
import crypto from "crypto";
import { env } from "../../config/env";
import { fixFilenameEncoding } from "../../utils/filename";

/*
 * Абстракция хранилища файлов. Сейчас — локальная ФС.
 * Интерфейс совместим с будущим адаптером Supabase Storage / S3.
 */
export interface StorageProvider {
  save(buffer: Buffer, key: string): Promise<string>; // -> ключ
  read(key: string): Promise<Buffer>;
  exists(key: string): Promise<boolean>;
  remove(key: string): Promise<void>;
  publicUrl(key: string): string;
  absolutePath(key: string): string;
}

class LocalStorage implements StorageProvider {
  private root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
    fs.mkdirSync(this.root, { recursive: true });
  }

  absolutePath(key: string): string {
    const safe = key.replace(/\.\.(\/|\\)/g, "");
    return path.join(this.root, safe);
  }

  async save(buffer: Buffer, key: string): Promise<string> {
    const abs = this.absolutePath(key);
    await fs.promises.mkdir(path.dirname(abs), { recursive: true });
    await fs.promises.writeFile(abs, buffer);
    return key;
  }

  async read(key: string): Promise<Buffer> {
    return fs.promises.readFile(this.absolutePath(key));
  }

  async exists(key: string): Promise<boolean> {
    try {
      await fs.promises.access(this.absolutePath(key));
      return true;
    } catch {
      return false;
    }
  }

  async remove(key: string): Promise<void> {
    try {
      await fs.promises.unlink(this.absolutePath(key));
    } catch {
      /* ignore */
    }
  }

  publicUrl(key: string): string {
    return `${env.publicBaseUrl}/api/files/${encodeURIComponent(key)}`;
  }
}

export const storage: StorageProvider = new LocalStorage(env.storageDir);

/* Генерирует уникальный ключ внутри папки заказа. */
export function orderKey(orderId: string, name: string): string {
  const rnd = crypto.randomBytes(4).toString("hex");
  const fixed = fixFilenameEncoding(name);
  const ext = path.extname(fixed) || ".bin";
  const base = path.basename(fixed, ext);
  const clean = base.replace(/[^\w.\-а-яёА-ЯЁ ]+/gi, "_").trim().slice(0, 80) || "document";
  return `orders/${orderId}/${rnd}_${clean}${ext}`;
}
