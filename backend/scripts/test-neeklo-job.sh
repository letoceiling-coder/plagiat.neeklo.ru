#!/bin/bash
KEY=$(grep NEEKLO_PARSER_KEY /opt/plagiat/.env | cut -d= -f2)
H=(-H "X-Parser-Key: $KEY" -H "x-api-key: $KEY" -H "Content-Type: application/json")

JOB=$(curl -s -X POST "${H[@]}" "http://127.0.0.1:8767/parser/jobs" \
  -d '{"mode":"urls","urls":["https://www.audit-it.ru/articles/","https://cyberleninka.ru/article/n/marketing-vzaimootnosheniy-s-potrebitelem"]}' \
  | python3 -c 'import sys,json; print(json.load(sys.stdin).get("jobId",""))')
echo "jobId=$JOB"

for i in 1 2 3 4 5 6 7 8 9 10; do
  sleep 5
  R=$(curl -s "${H[@]}" "http://127.0.0.1:8767/parser/jobs/$JOB")
  echo "poll$i: $(echo $R | head -c 1500)"
  echo "$R" | grep -q '"status":"done"' && break
  echo "$R" | grep -q '"status":"failed"' && break
done
