#!/bin/bash
KEY=$(grep NEEKLO_PARSER_KEY /opt/plagiat/.env | cut -d= -f2)

test_url() {
  local U="$1"
  echo "=== $U ==="
  for ep in "GET https://api.neeklo.ru/parser/?url=$U" "POST https://api.neeklo.ru/parser/parse" "POST https://api.neeklo.ru/parser/fetch"; do
    echo "  $ep"
    if echo "$ep" | grep -q GET; then
      curl -s "$ep" -H "X-Parser-Key: $KEY" -H "x-api-key: $KEY" | head -c 300
    else
      path=$(echo "$ep" | awk '{print $2}')
      curl -s -X POST "$path" -H "Content-Type: application/json" -H "X-Parser-Key: $KEY" -H "x-api-key: $KEY" -d "{\"url\":\"$U\"}" | head -c 300
    fi
    echo
  done
}

test_url "https://cyberleninka.ru/article/n/marketing-vzaimootnosheniy-s-potrebitelem"
test_url "https://cyberleninka.ru/article/n/marketing-vzaimootnosheniy"
