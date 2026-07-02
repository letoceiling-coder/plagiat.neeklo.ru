#!/bin/bash
set -e
ID="${1:-593fa6a6-a3a1-4477-86ac-6cd422266cbc}"
docker exec plagiat-backend-1 node <<NODE
const { sanitizeAllSections } = require('./dist/services/generation/section-sanitize');
const { finalizeExports } = require('./dist/services/generation/ap-pass');
(async () => {
  const n = await sanitizeAllSections('$ID');
  console.log('sanitized sections:', n);
  await finalizeExports('$ID');
  console.log('export ok');
})().catch((e) => { console.error(e); process.exit(1); });
NODE
