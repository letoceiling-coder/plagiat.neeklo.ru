#!/bin/bash
KEY=$(grep NEEKLO_PARSER_KEY /opt/plagiat/.env | cut -d= -f2)
BASE="http://127.0.0.1:8767/parser"
H=(-H "X-Parser-Key: $KEY" -H "x-api-key: $KEY")

echo "== routes =="
curl -s "${H[@]}" "$BASE/" | head -c 500; echo
curl -s "${H[@]}" "$BASE/health" | head -c 500; echo
curl -s "${H[@]}" "$BASE/sites" | head -c 500; echo

for U in \
  "https://urait.ru/book/marketing" \
  "https://www.elibrary.ru/item.asp?id=12345678" \
  "https://cyberleninka.ru/article/n/marketing-vzaimootnosheniy-s-potrebitelem" \
  "https://www.rbc.ru/economics/01/01/2024/1234567890abcdef"
do
  echo "== POST parse $U =="
  curl -s -X POST "${H[@]}" -H "Content-Type: application/json" "$BASE/parse" -d "{\"url\":\"$U\"}" | head -c 400
  echo
done
