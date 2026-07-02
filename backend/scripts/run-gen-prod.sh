#!/bin/bash
set -e

python3 << 'PY'
import json
open("/tmp/gen_payload_ru.json", "w", encoding="utf-8").write(
    json.dumps(
        {
            "topic": "Маркетинг взаимоотношений с клиентами на примере ООО КУПИШУЗ",
            "workType": "vkr",
        },
        ensure_ascii=False,
    )
)
PY

docker cp /tmp/gen_payload_ru.json plagiat-backend-1:/tmp/gen_payload.json
ID=$(docker exec plagiat-backend-1 curl -s -X POST http://127.0.0.1:4000/api/generate/start \
  -H "Content-Type: application/json" \
  -d @/tmp/gen_payload.json | python3 -c 'import sys,json; print(json.load(sys.stdin)["id"])')

echo "PROJECT_ID=$ID" | tee /tmp/gen_result3.txt

for i in $(seq 1 40); do
  sleep 30
  S=$(docker exec plagiat-backend-1 curl -s "http://127.0.0.1:4000/api/generate/$ID")
  echo "poll$i: $S" | tee -a /tmp/full-gen-test3.log
  echo "$S" | grep -q '"status":"plan_ready"' && break
  echo "$S" | grep -q '"status":"error"' && exit 1
done

echo "Confirming..." | tee -a /tmp/full-gen-test3.log
docker exec plagiat-backend-1 curl -s -X POST "http://127.0.0.1:4000/api/generate/$ID/confirm" | tee -a /tmp/full-gen-test3.log
echo

for i in $(seq 1 80); do
  sleep 45
  S=$(docker exec plagiat-backend-1 curl -s "http://127.0.0.1:4000/api/generate/$ID")
  echo "write$i: $S" | tee -a /tmp/full-gen-test3.log
  echo "$S" | grep -q '"status":"done"' && break
  echo "$S" | grep -q '"status":"error"' && exit 1
done

echo "FINAL:" | tee -a /tmp/gen_result3.txt
docker exec plagiat-backend-1 curl -s "http://127.0.0.1:4000/api/generate/$ID" | tee -a /tmp/gen_result3.txt
