#!/bin/bash
set -e
ID="${1:-fbde6453-5fed-4bf6-9d98-a94076fb100b}"
LOG="/tmp/kupishuz-regen-${ID}.log"
echo "PROJECT_ID=$ID" | tee "$LOG"

for i in $(seq 1 40); do
  sleep 30
  S=$(docker exec plagiat-backend-1 curl -s "http://127.0.0.1:4000/api/generate/$ID")
  echo "poll$i: $S" | tee -a "$LOG"
  echo "$S" | grep -q '"status":"plan_ready"' && break
  echo "$S" | grep -q '"status":"error"' && exit 1
done

echo "Confirming..." | tee -a "$LOG"
docker exec plagiat-backend-1 curl -s -X POST "http://127.0.0.1:4000/api/generate/$ID/confirm" | tee -a "$LOG"
echo

for i in $(seq 1 90); do
  sleep 45
  S=$(docker exec plagiat-backend-1 curl -s "http://127.0.0.1:4000/api/generate/$ID")
  echo "write$i: $S" | tee -a "$LOG"
  echo "$S" | grep -q '"status":"done"' && break
  echo "$S" | grep -q '"status":"error"' && exit 1
done

echo "FINAL:" | tee -a "$LOG"
docker exec plagiat-backend-1 curl -s "http://127.0.0.1:4000/api/generate/$ID" | tee -a "$LOG"
