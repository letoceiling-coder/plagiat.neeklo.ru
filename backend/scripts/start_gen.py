import json
import urllib.request

payload = {
    "topic": "Маркетинг взаимоотношений с клиентами на примере ООО КУПИШУЗ",
    "workType": "vkr",
}
data = json.dumps(payload).encode("utf-8")
req = urllib.request.Request(
    "http://127.0.0.1:4000/api/generate/start",
    data=data,
    headers={"Content-Type": "application/json"},
    method="POST",
)
with urllib.request.urlopen(req, timeout=30) as r:
    print(r.read().decode())
