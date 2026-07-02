const fs = require("fs");
const { analyzeOriginality } = require("./dist/services/antiplagiat/originality-analyzer");
const { extractDocument } = require("./dist/services/extract");

(async () => {
  const path = process.argv[2] || "/tmp/chichua_ref.docx";
  const buf = fs.readFileSync(path);
  const doc = await extractDocument(buf, "docx");
  const r = analyzeOriginality({ text: doc.text });
  console.log(JSON.stringify(r, null, 2));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
