#!/bin/bash
grep -A5 "upstream pc_parser" /etc/nginx/sites-enabled/api.neeklo.ru.conf
echo "---"
curl -s http://127.0.0.1:8767/parser/health 2>/dev/null | head -c 500
echo
curl -s http://127.0.0.1:8767/parser/ 2>/dev/null | head -c 500
echo
KEY=$(grep NEEKLO_PARSER_KEY /opt/plagiat/.env | cut -d= -f2)
curl -s http://127.0.0.1:8767/parser/ -H "Authorization: Bearer $KEY" | head -c 500
echo
curl -s -X POST http://127.0.0.1:8767/parser/parse -H "Content-Type: application/json" -H "Authorization: Bearer $KEY" -d '{"url":"https://cyberleninka.ru/article/n/marketing-vzaimootnosheniy-s-potrebitelem"}' | head -c 800
