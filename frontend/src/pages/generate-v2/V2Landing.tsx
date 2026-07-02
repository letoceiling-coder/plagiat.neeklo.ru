import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { PageHeader } from "../../components/common";
import { apiError, getV2Health, runV2Pipeline, startGenerationV2 } from "../../lib/generate-v2-api";

export default function V2Landing() {
  const navigate = useNavigate();
  const [topic, setTopic] = useState("");
  const [health, setHealth] = useState<{ ok: boolean; pipelineVersion: string; phase: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getV2Health().then(setHealth).catch(() => undefined);
  }, []);

  const onStart = async () => {
    if (topic.trim().length < 5) {
      setError("Тема должна содержать минимум 5 символов");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await runV2Pipeline({ topic: topic.trim() });
      navigate(`/generate/v2/${res.projectId}/pipeline`);
    } catch (e) {
      setError(apiError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Генерация ВКР v2"
        subtitle="Phase 5B — E2E + Continuous Learning + Adaptive Optimization."
      />
      <div className="card mx-auto max-w-2xl space-y-4 p-6">
        {health && (
          <p className="text-xs text-ink-400">
            API v2 · pipeline {health.pipelineVersion} · phase {health.phase}
            {" · "}
            <Link to="/generate/v2/continuous-learning" className="text-brand-300 hover:underline">
              Continuous Learning
            </Link>
            {" · "}
            <Link to="/generate/v2/optimization-admin" className="text-brand-300 hover:underline">
              Optimization Admin
            </Link>
            {" · "}
            <Link to="/generate/v2/production-validation" className="text-brand-300 hover:underline">
              Production Validation
            </Link>
          </p>
        )}
        <label className="block text-sm font-medium text-ink-200">Тема выпускной работы</label>
        <textarea
          className="input min-h-[100px] w-full"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Например: Цифровая трансформация бухгалтерского учёта на предприятии..."
        />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button type="button" className="btn-primary w-full" disabled={loading} onClick={onStart}>
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Запуск…
            </span>
          ) : (
            "E2E Pipeline (4A)"
          )}
        </button>
        <button
          type="button"
          className="btn-secondary w-full"
          disabled={loading}
          onClick={async () => {
            if (topic.trim().length < 5) {
              setError("Тема должна содержать минимум 5 символов");
              return;
            }
            setLoading(true);
            setError("");
            try {
              const { id } = await startGenerationV2(topic.trim());
              navigate(`/generate/v2/${id}/research`);
            } catch (e) {
              setError(apiError(e));
            } finally {
              setLoading(false);
            }
          }}
        >
          Пошаговый режим (Research)
        </button>
      </div>
    </div>
  );
}
