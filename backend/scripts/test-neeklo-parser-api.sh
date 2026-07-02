#!/bin/bash
KEY=$(grep NEEKLO_PARSER_KEY /opt/plagiat/.env | cut -d= -f2)
BASE="http://127.0.0.1:8767/parser"
H=(-H "X-Parser-Key: $KEY" -H "x-api-key: $KEY" -H "Content-Type: application/json")

for body in \
  '{"mode":"urls","urls":["https://www.audit-it.ru/articles/"]}' \
  '{"mode":"parse","url":"https://www.audit-it.ru/"}' \
  '{"query":"маркетинг CRM","mode":"research","limit":3}' \
  '{"url":"https://www.audit-it.ru/","goal":"extract article text"}'
do
  echo "== POST /parser =="
  echo "$body"
  curl -s -X POST "${H[@]}" "$BASE" -d "$body" | head -c 1200
  echo -e "\n"
done

curl -s "${H[@]}" -X POST "$BASE/jobs" -d '{"mode":"urls","urls":["https://cyberleninka.ru/article/n/marketing-vzaimootnosheniy-s-potrebitelem"]}' | head -c 800
echo
