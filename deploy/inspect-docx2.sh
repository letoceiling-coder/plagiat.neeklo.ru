#!/usr/bin/env bash
KEY="orders/407996c8-759d-45f5-adeb-814abdcb3c49/e78740a9_______________рерайт.docx"
docker exec plagiat-backend-1 node -e "
const fs=require('fs');
const { extractDocx } = require('./dist/services/extract');
extractDocx(fs.readFileSync('/app/storage/$KEY')).then(d=>{
  const single=d.blocks.filter(b=>b.text.length===1);
  const short=d.blocks.filter(b=>b.text.length>0 && b.text.length<=3);
  console.log('total', d.blocks.length, 'single char', single.length, 'short<=3', short.length);
  if(single.length) console.log('single samples', single.slice(0,10).map(b=>b.text));
  const longPara=d.blocks.filter(b=>b.type==='paragraph' && b.text.length>50);
  console.log('long paras', longPara.length, 'avg len', Math.round(longPara.reduce((s,b)=>s+b.text.length,0)/Math.max(1,longPara.length)));
});
"
