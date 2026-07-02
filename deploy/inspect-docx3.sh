#!/usr/bin/env bash
KEY="orders/407996c8-759d-45f5-adeb-814abdcb3c49/e78740a9_______________рерайт.docx"
docker exec plagiat-backend-1 node -e "
const fs=require('fs');
const { extractDocx } = require('./dist/services/extract');
extractDocx(fs.readFileSync('/app/storage/$KEY')).then(d=>{
  for (const b of d.blocks) {
    if (/[\u000b\u000c\u0085\u2028\u2029]/.test(b.text)) console.log('weird ws', b.type, JSON.stringify(b.text.slice(0,40)));
    if (b.text.includes('\u000b')) console.log('vertical tab found');
  }
  const sample = d.blocks.find(b=>b.text.includes('ВЫБОРЫ'));
  console.log('VYBORY block', sample ? {len: sample.text.length, text: sample.text.slice(0,200)} : 'none');
});
"
