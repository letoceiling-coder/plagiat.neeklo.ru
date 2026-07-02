#!/bin/bash
# Прогон бенчмарка: 4 темы как в папке вкр
set -e
API="http://127.0.0.1:8097/api/generate"
TOPICS="/opt/plagiat/backend/scripts/benchmark-topics.json"

python3 << 'PY'
import json, urllib.request, time, sys

with open("/opt/plagiat/backend/scripts/benchmark-topics.json", encoding="utf-8") as f:
    topics = json.load(f)

results = []
for t in topics:
    print(f"\n=== START {t['id']}: {t['topic'][:60]}... ===")
    payload = json.dumps({"topic": t["topic"], "workType": "vkr"}).encode("utf-8")
    req = urllib.request.Request(f"{API}/start", data=payload, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=60) as r:
        data = json.loads(r.read())
    pid = data["id"]
    print(f"project={pid}")

    for _ in range(40):
        time.sleep(20)
        st = json.loads(urllib.request.urlopen(f"{API}/{pid}", timeout=30).read())
        print(f"  status={st.get('status')} progress={st.get('progress')}")
        if st.get("status") == "plan_ready":
            break
        if st.get("status") == "error":
            print(f"ERROR: {st.get('errorText')}")
            results.append({"id": t["id"], "project": pid, "error": st.get("errorText")})
            break
    else:
        results.append({"id": t["id"], "project": pid, "error": "plan timeout"})
        continue

    if st.get("status") != "plan_ready":
        continue

    urllib.request.urlopen(urllib.request.Request(f"{API}/{pid}/confirm", method="POST"), timeout=30)
    print("  confirmed")

    for _ in range(80):
        time.sleep(45)
        st = json.loads(urllib.request.urlopen(f"{API}/{pid}", timeout=30).read())
        print(f"  gen status={st.get('status')} ap={st.get('scoreAp')}")
        if st.get("status") == "done":
            results.append({"id": t["id"], "project": pid, "scoreAp": st.get("scoreAp"), "status": "done"})
            break
        if st.get("status") == "error":
            results.append({"id": t["id"], "project": pid, "error": st.get("errorText")})
            break

print("\n=== RESULTS ===")
print(json.dumps(results, ensure_ascii=False, indent=2))
with open("/tmp/benchmark_results.json", "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)
PY
