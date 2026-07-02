import { describe, it, expect } from "vitest";
import { fixFilenameEncoding } from "../src/utils/filename";

describe("fixFilenameEncoding", () => {
  it("восстанавливает кириллицу из mojibake (latin1 вместо utf8)", () => {
    const broken = Buffer.from(
      "Передача_недвижимости_по_договору.docx",
      "utf8"
    ).toString("latin1");
    expect(fixFilenameEncoding(broken)).toBe("Передача_недвижимости_по_договору.docx");
  });

  it("не портит уже корректное имя", () => {
    expect(fixFilenameEncoding("report_final.docx")).toBe("report_final.docx");
    expect(fixFilenameEncoding("Отчёт_2026.docx")).toBe("Отчёт_2026.docx");
  });
});
