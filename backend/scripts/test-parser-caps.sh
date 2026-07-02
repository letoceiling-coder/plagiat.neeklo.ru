#!/bin/bash
KEY=$(grep NEEKLO_PARSER_KEY /opt/plagiat/.env | cut -d= -f2)
curl -s -H "X-Parser-Key: $KEY" "http://127.0.0.1:8767/parser/capabilities" > /tmp/caps.json
python3 << 'PY'
import json
d=json.load(open("/tmp/caps.json"))
caps=d.get("capabilities",{})
for k in sorted(caps.keys()):
    print(k)
PY
