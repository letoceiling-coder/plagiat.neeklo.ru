#!/bin/bash
KEY=$(grep NEEKLO_PARSER_KEY /opt/plagiat/.env | cut -d= -f2)
python3 << 'PY'
import json, urllib.request
req = urllib.request.Request(
    "http://127.0.0.1:8767/parser/capabilities",
    headers={"X-Parser-Key": open("/opt/plagiat/.env").read().split("NEEKLO_PARSER_KEY=")[1].split()[0]},
)
d = json.load(urllib.request.urlopen(req))
print(json.dumps(d["capabilities"].get("urls", {}), indent=2, ensure_ascii=False)[:3000])
PY
