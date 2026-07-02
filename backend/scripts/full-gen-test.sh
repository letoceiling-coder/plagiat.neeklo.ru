#!/bin/bash
set -e
sleep 6
docker cp /tmp/gen_payload_ru.json plagiat-backend-1:/tmp/gen_payload.json
ID=$(docker exec plagiat-backend-1 curl -s -X POST http://127.0.0.1:4000/api/generate/start \
  -H 'Content-Type: application/json' -d @/tmp/gen_payload.json | python3 -c 'import sys,json; print(json.load(sys.stdin)["id"])')
echo "PROJECT_ID=$ID"

for i in $(seq 1 25); do
  sleep 30
  S=$(docker exec plagiat-backend-1 curl -s "http://127.0.0.1:4000/api/generate/$ID")
  echo "poll$i: $S"
  echo "$S" | grep -q '"status":"plan_ready"' && break
  echo "$S" | grep -q '"status":"error"' && exit 1
done

echo "Confirming..."
docker exec plagiat-backend-1 curl -s -X POST "http://127.0.0.1:4000/api/generate/$ID/confirm"
echo

for i in $(seq 1 50); do
  sleep 45
  S=$(docker exec plagiat-backend-1 curl -s "http://127.0.0.1:4000/api/generate/$ID")
  echo "write$i: $S"
  echo "$S" | grep -q '"status":"done"' && break
  echo "$S" | grep -q '"status":"error"' && exit 1
done

echo "FINAL_ID=$ID" > /tmp/gen_result.txt
docker exec plagiat-backend-1 curl -s "http://127.0.0.1:4000/api/generate/$ID" >> /tmp/gen_result.txt
