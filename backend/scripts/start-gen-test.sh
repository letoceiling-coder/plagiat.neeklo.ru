#!/bin/bash
python3 << 'PY'
import json, urllib.request

payload = json.dumps({
    "topic": "Маркетинг взаимоотношений с клиентами на примере ООО КУПИШУЗ",
    "workType": "vkr",
}).encode("utf-8")

req = urllib.request.Request(
    "http://127.0.0.1:8097/api/generate/start",
    data=payload,
    headers={"Content-Type": "application/json"},
    method="POST",
)
with urllib.request.urlopen(req) as r:
    print(r.read().decode())
PY
