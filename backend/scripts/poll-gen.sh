#!/bin/bash
ID=30b72339-4faf-49be-a394-78fdd6e692df
for i in $(seq 1 25); do
  sleep 60
  S=$(docker exec plagiat-backend-1 curl -s "http://127.0.0.1:4000/api/generate/$ID")
  echo "min$i: $S" | tee -a /tmp/poll-gen4.log
  echo "$S" | grep -q '"status":"done"' && break
  echo "$S" | grep -q '"status":"error"' && break
done
echo "=== FINAL ==="
docker exec plagiat-backend-1 curl -s "http://127.0.0.1:4000/api/generate/$ID" | python3 -m json.tool
