import crypto from "crypto";
import { env } from "../../config/env";

/*
 * AES-256-GCM шифрование для секретов (учётные данные Антиплагиата и т.п.).
 * Ключ — 32 байта в hex (CRYPTO_KEY). Формат хранения: iv:authTag:ciphertext (hex).
 */

function getKey(): Buffer {
  const key = Buffer.from(env.cryptoKey, "hex");
  if (key.length !== 32) {
    // Если ключ задан некорректно — детерминированно растягиваем строку до 32 байт.
    return crypto.createHash("sha256").update(env.cryptoKey).digest();
  }
  return key;
}

export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString("hex"), tag.toString("hex"), enc.toString("hex")].join(":");
}

export function decrypt(payload: string): string {
  const [ivHex, tagHex, dataHex] = payload.split(":");
  if (!ivHex || !tagHex || !dataHex) {
    throw new Error("Некорректный формат зашифрованного значения");
  }
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getKey(),
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const dec = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return dec.toString("utf8");
}

export function safeDecrypt(payload: string | null | undefined): string {
  if (!payload) return "";
  try {
    return decrypt(payload);
  } catch {
    return "";
  }
}
