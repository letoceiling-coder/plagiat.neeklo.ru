import prisma from "../lib/prisma";
import { encrypt, safeDecrypt } from "./crypto";
import { env } from "../config/env";

/* Ключи, значения которых хранятся в зашифрованном виде. */
export const SECRET_KEYS = new Set(["openrouter_api_key"]);

/* Промпты рерайтинга по умолчанию (научный стиль, русский язык). */
export const DEFAULT_PROMPT_UNIQUENESS = `Ты — академический редактор. Перепиши научный текст так, чтобы значительно повысить его уникальность, сохранив смысл, терминологию и научный стиль.
Правила:
- Перефразируй предложения, меняй порядок слов и синтаксические конструкции.
- Заменяй слова синонимами там, где это уместно, без искажения смысла.
- Не добавляй новых фактов, не удаляй важные детали.
- Сохраняй академический тон, не делай текст разговорным.
- Сохраняй числа, формулы, названия, цитаты и ссылки без изменений.
Верни ТОЛЬКО переписанный текст без комментариев.`;

export const DEFAULT_PROMPT_DEAI = `Ты — редактор, убирающий признаки сгенерированного ИИ текста (гуманизация).
Правила:
- Разбивай однотипные длинные предложения, варьируй их длину.
- Убирай шаблонные обороты, характерные для нейросетей ("важно отметить", "в заключение", "таким образом" в избытке).
- Добавляй естественные авторские связки и переходы.
- Сохраняй научный стиль и смысл, термины и факты не меняй.
- Не добавляй новой информации.
Верни ТОЛЬКО переработанный текст без комментариев.`;

export const DEFAULT_SETTINGS: Record<string, string> = {
  ai_provider: "real",
  openrouter_model: env.openrouterModel,
  openrouter_api_key: "",
  prompt_uniqueness: DEFAULT_PROMPT_UNIQUENESS,
  prompt_deai: DEFAULT_PROMPT_DEAI,
  target_uniqueness: "82",
  rewrite_max_iterations: "5",
};

export interface PublicSetting {
  key: string;
  value: string;
  encrypted: boolean;
  hasValue: boolean;
}

/* Возвращает расшифрованное значение настройки (с фолбэком на дефолт). */
export async function getSetting(key: string): Promise<string> {
  const row = await prisma.setting.findUnique({ where: { key } });
  if (!row) return DEFAULT_SETTINGS[key] ?? "";
  if (row.encrypted) return safeDecrypt(row.value);
  return row.value;
}

export async function getSettings(keys: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const k of keys) out[k] = await getSetting(k);
  return out;
}

/* Сохраняет настройку; секретные ключи шифруются. Пустое значение секрета — не перезаписываем. */
export async function setSetting(key: string, value: string): Promise<void> {
  const isSecret = SECRET_KEYS.has(key);
  if (isSecret && value === "") return; // не затираем существующий секрет пустым
  const stored = isSecret ? encrypt(value) : value;
  await prisma.setting.upsert({
    where: { key },
    create: { key, value: stored, encrypted: isSecret },
    update: { value: stored, encrypted: isSecret },
  });
}

/* Список настроек для админки: секреты маскируются. */
export async function listPublicSettings(): Promise<PublicSetting[]> {
  const rows = await prisma.setting.findMany();
  const map = new Map(rows.map((r) => [r.key, r]));
  const keys = new Set([...Object.keys(DEFAULT_SETTINGS), ...map.keys()]);
  const result: PublicSetting[] = [];
  for (const key of keys) {
    const row = map.get(key);
    const encrypted = SECRET_KEYS.has(key);
    const rawValue = row ? row.value : DEFAULT_SETTINGS[key] ?? "";
    const hasValue = encrypted ? Boolean(row?.value) : rawValue !== "";
    result.push({
      key,
      value: encrypted ? "" : rawValue, // секреты не отдаём
      encrypted,
      hasValue,
    });
  }
  return result.sort((a, b) => a.key.localeCompare(b.key));
}
