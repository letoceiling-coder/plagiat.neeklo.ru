/**
 * Сравнение оригинальности эталонной ВКР и сгенерированной.
 * Запуск в контейнере: npx ts-node scripts/benchmark-originality.ts [projectId]
 */
import fs from "fs";
import { analyzeOriginality } from "../src/services/antiplagiat/originality-analyzer";
import { extractDocument } from "../src/services/extract";

async function main() {
  const refPath = process.argv[2];
  const genPath = process.argv[3];

  if (refPath && fs.existsSync(refPath)) {
    const buf = fs.readFileSync(refPath);
    const doc = await extractDocument(buf, "docx");
    const r = analyzeOriginality({ text: doc.text });
    console.log("=== ЭТАЛОН:", refPath);
    console.log(JSON.stringify(r, null, 2));
  }

  if (genPath && fs.existsSync(genPath)) {
    const buf = fs.readFileSync(genPath);
    const doc = await extractDocument(buf, "docx");
    const r = analyzeOriginality({ text: doc.text });
    console.log("=== СГЕНЕРИРОВАНО:", genPath);
    console.log(JSON.stringify(r, null, 2));
  }

  if (!refPath && !genPath) {
    console.log("Usage: ts-node scripts/benchmark-originality.ts <ref.docx> [gen.docx]");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
