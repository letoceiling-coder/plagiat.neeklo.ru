/*
 * Multer/busboy интерпретируют UTF-8 имя файла как Latin-1.
 * Восстанавливаем кириллицу; если уже корректно — не трогаем.
 */
export function fixFilenameEncoding(name: string): string {
  if (!name) return name;
  if (/[\u0400-\u04FF]/.test(name)) return name;

  if (/[\u0080-\u00ff]/.test(name) || /[ÐÑÃ][\u0080-\u00ff]/.test(name)) {
    const fixed = Buffer.from(name, "latin1").toString("utf8");
    if (/[\u0400-\u04FF]/.test(fixed)) return fixed;
    if (!/[\u0080-\u00ff]/.test(fixed) && fixed.length > 0) return fixed;
  }
  return name;
}
