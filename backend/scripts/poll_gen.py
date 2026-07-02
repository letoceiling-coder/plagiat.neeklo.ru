import json
import sys
import time
import urllib.request

project_id = sys.argv[1] if len(sys.argv) > 1 else None
if not project_id:
    print("Usage: poll_gen.py <project_id>")
    sys.exit(1)

url = f"http://127.0.0.1:4000/api/generate/{project_id}"
for _ in range(120):
    with urllib.request.urlopen(url, timeout=15) as r:
        p = json.loads(r.read().decode())
    print(json.dumps(p, ensure_ascii=False))
    if p.get("status") in ("done", "error", "plan_ready"):
        break
    time.sleep(15)
