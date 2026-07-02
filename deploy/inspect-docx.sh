#!/usr/bin/env bash
KEY="orders/407996c8-759d-45f5-adeb-814abdcb3c49/e78740a9_______________рерайт.docx"
docker exec plagiat-backend-1 node -e "
const fs=require('fs');
const path='/app/storage/$KEY';
const b=fs.readFileSync(path);
console.log('size', b.length);
console.log('magic', b.slice(0,4).toString('hex'), b.slice(0,2).toString());
const { extractDocx } = require('./dist/services/extract');
extractDocx(b).then(d=>{
  console.log('blocks', d.blocks.length);
  console.log('sample blocks', d.blocks.slice(0,5).map(x=>({type:x.type, len:x.text.length, text:x.text.slice(0,80)})));
}).catch(e=>console.error('extract err', e.message));
"
