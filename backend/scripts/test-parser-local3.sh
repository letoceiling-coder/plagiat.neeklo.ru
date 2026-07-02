#!/bin/bash
KEY=$(grep NEEKLO_PARSER_KEY /opt/plagiat/.env | cut -d= -f2)
BASE="http://127.0.0.1:8767/parser"
H=(-H "X-Parser-Key: $KEY" -H "x-api-key: $KEY")

curl -s "${H[@]}" "$BASE/capabilities" | python3 -m json.tool 2>/dev/null | head -80
echo "--- research ---"
curl -s -X POST "${H[@]}" -H "Content-Type: application/json" "$BASE/research" \
  -d '{"query":"маркетинг взаимоотношений с клиентами","limit":5}' | head -c 2000
echo
echo "--- urls ---"
curl -s -X POST "${H[@]}" -H "Content-Type: application/json" "$BASE/urls" \
  -d '{"urls":["https://cyberleninka.ru/article/n/marketing-vzaimootnosheniy-s-potrebitelem"]}' | head -c 2000
