#!/bin/bash
KEY=$(grep NEEKLO_PARSER_KEY /opt/plagiat/.env | cut -d= -f2)
URL="https://doi.org/10.1016/j.jbusres.2018.09.017"
echo "Testing parser for $URL"
curl -s -X POST "https://api.neeklo.ru/parser/parse" \
  -H "Content-Type: application/json" \
  -H "X-Parser-Key: $KEY" \
  -d "{\"url\":\"$URL\"}" | head -c 500
echo
echo "--- verify HEAD ---"
curl -sI "$URL" | head -3
