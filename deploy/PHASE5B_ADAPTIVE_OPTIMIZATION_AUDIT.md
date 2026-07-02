# Phase 5B — Adaptive Optimization Engine Audit

> **Status:** Complete (additive module).  
> **Rule:** Writer Engine, Pipeline coordinator/handler, architecture/contracts — **unchanged**.  
> **Data source:** Continuous Learning (Phase 5A).

---

## 1. Summary

The **Adaptive Optimization Engine** consumes Continuous Learning dashboards (prompt/model rankings, topic statistics, quality/cost trends, regression) and produces optimization **decisions**. Each decision is validated in **Simulation** (100 golden cases). If quality improves and cost does not rise more than **5%**, the change becomes a **Candidate** — visible in the admin panel for **Approve / Reject / Rollback**. Approved changes are stored as **versioned config overlays** (not wired into Writer/Pipeline runtime).

| Metric | Value |
|--------|-------|
| Phase | **5B** |
| Golden simulation cases | **100** |
| Max cost increase (auto-candidate) | **5%** |
| Storage | `data/adaptive-optimization/` |
| Health | `phase: "5B"` |

---

## 2. Module Structure

| Component | Path |
|-----------|------|
| Analysis Engine | `adaptive-optimization/analysis-engine.ts` |
| Decision Engine | `adaptive-optimization/decision-engine.ts` |
| Simulation Engine | `adaptive-optimization/simulation-engine.ts` |
| Simulation Projector | `adaptive-optimization/simulation-projector.ts` |
| Candidate Manager | `adaptive-optimization/candidate-manager.ts` |
| Rollback Engine | `adaptive-optimization/rollback-engine.ts` |
| Optimization History | `adaptive-optimization/optimization-history.ts` |
| Optimization Dashboard | `adaptive-optimization/optimization-dashboard.ts` |
| API Handler | `adaptive-optimization/optimization-handler.ts` |
| Types | `shared/types/adaptive-optimization.types.ts` |
| Admin UI | `frontend/.../V2OptimizationAdmin.tsx` |
| CLI | `scripts/v5b-adaptive-optimization-cycle.ts` |

---

## 3. Decision Engine

Automatically analyzes (via Continuous Learning):

| Input | Source |
|-------|--------|
| Prompt Ranking | `getContinuousLearningDashboards().promptRanking` |
| Model Ranking | `modelRanking` |
| Topic Statistics | `topicStatistics` |
| Quality Trends | `qualityTrend` |
| Cost Trends | `costTrend` |
| Regression Dashboard | `regression` |

### Supported decisions

| Dimension | Action example |
|-----------|----------------|
| `prompt` | Switch to top-ranked prompt |
| `model` | Switch to top-ranked model |
| `token_budget` | Reduce budget on cost regression |
| `length_planner` | Expand targets on quality regression |
| `context_compression` | Relax compression for weak topics |
| `citation_strategy` | Strengthen GOST citations |
| `terminology_strategy` | Ultra-strict domain terms |
| `academic_style_strategy` | Formal-plus style on regression |

Each decision includes: `patch` (from/to), `confidence`, `evidence[]`, `rationale`.

**API:** `GET /api/generate/v2/optimization/decision-engine`

---

## 4. Simulation

Flow per decision:

1. Run (or reuse) Writer Quality benchmark on **100 golden cases** (`runBenchmarkSuite({ limit: 100 })`).
2. Project quality/cost impact via `simulation-projector` using CL rankings (Writer Engine unchanged).
3. **Pass criteria:** `qualityDelta > 0` AND `costDeltaPercent ≤ 5%`.
4. On pass → create **Candidate** (status `candidate`, not applied).

**API:** `GET /api/generate/v2/optimization/simulation-report`  
**Cycle:** `POST /api/generate/v2/optimization/run-cycle`

---

## 5. Candidate → Admin

| Action | Route | Effect |
|--------|-------|--------|
| Approve | `POST .../candidates/:id/approve` | Creates config version N+1, updates baseline snapshot |
| Reject | `POST .../candidates/:id/reject` | Marks rejected, history entry |
| Rollback | `POST .../optimization/rollback` | Restores previous config version |

**UI:** `/generate/v2/optimization-admin`

Candidates are **never auto-applied** — admin must Approve.

---

## 6. Rollback Engine

- All config changes stored in `config-versions.json` with `version`, `status`, `patches`, `snapshot`.
- Rollback sets previous version to `active`, marks current as `rolled_back`.
- History records every rollback with `fromVersion` / `toVersion`.

---

## 7. Optimization History

Persisted in `data/adaptive-optimization/history.json`.

Actions: `decision`, `simulation`, `candidate`, `approve`, `reject`, `rollback`, `cycle`.

**API:** `GET /api/generate/v2/optimization/history`

---

## 8. Optimization Dashboard

**API:** `GET /api/generate/v2/optimization/dashboard`

Returns: active config version, pending/approved candidates, simulation count, last cycle time, CL analysis snapshot, recent history.

---

## 9. API Reference

| Method | Route |
|--------|-------|
| GET | `/api/generate/v2/optimization` |
| GET | `/api/generate/v2/optimization/dashboard` |
| GET | `/api/generate/v2/optimization/history` |
| GET | `/api/generate/v2/optimization/candidates` |
| GET | `/api/generate/v2/optimization/simulations` |
| GET | `/api/generate/v2/optimization/config-versions` |
| GET | `/api/generate/v2/optimization/decision-engine` |
| GET | `/api/generate/v2/optimization/simulation-report` |
| POST | `/api/generate/v2/optimization/run-cycle` |
| POST | `/api/generate/v2/optimization/candidates/:id/approve` |
| POST | `/api/generate/v2/optimization/candidates/:id/reject` |
| POST | `/api/generate/v2/optimization/rollback` |

---

## 10. Constraints Compliance

| Constraint | Status |
|------------|--------|
| Architecture unchanged | ✅ Additive module only |
| Pipeline unchanged | ✅ No edits to pipeline-coordinator/handler |
| Writer Engine unchanged | ✅ Simulation uses existing benchmark; projection overlay only |
| Uses Continuous Learning | ✅ Analysis reads CL dashboards |
| Simulation 100 golden cases | ✅ `GOLDEN_SIMULATION_CASES = 100` |
| Candidate gate (quality↑, cost≤+5%) | ✅ `simulation-engine.ts` |
| Admin Approve/Reject/Rollback | ✅ API + UI |
| Versioned changes | ✅ `config-versions.json` |
| Optimization History | ✅ `history.json` |
| Optimization Dashboard | ✅ API + Admin UI |

**Note:** Approved config overlays are stored for governance; runtime Writer/Pipeline integration is intentionally out of scope per sprint constraints.

---

## 11. CLI

```bash
cd backend
node node_modules/tsx/dist/cli.mjs scripts/v5b-adaptive-optimization-cycle.ts --skip-benchmark
```

Options: `--dry-run`, `--skip-benchmark`

---

## 12. Deliverables Checklist

| # | Deliverable | Location |
|---|-------------|----------|
| 1 | Full audit | This document |
| 2 | Decision Engine | `decision-engine.ts` + API `/decision-engine` |
| 3 | Simulation Report | `simulation-engine.ts` + API `/simulation-report` |
| 4 | Optimization History | `optimization-history.ts` + `history.json` |
| 5 | Rollback | `rollback-engine.ts` + API `/rollback` |
| 6 | Admin UI | `/generate/v2/optimization-admin` |

---

*Phase 5B complete. Stop.*
