import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Download } from "lucide-react";
import { PageHeader, Spinner } from "../../components/common";
import { apiError, getV2PipelineDocument } from "../../lib/generate-v2-api";

export default function V2Result() {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ words: number; refs: number; bytes: number } | null>(null);

  useEffect(() => {
    if (!id) return;
    getV2PipelineDocument(id)
      .then((res) => {
        setDownloadUrl(res.downloadUrl);
        if (res.document?.metadata) {
          setMeta({
            words: res.document.metadata.totalWords,
            refs: res.document.metadata.referenceCount,
            bytes: res.document.metadata.docxSizeBytes,
          });
        }
      })
      .catch((e) => setError(apiError(e)))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div>
      <PageHeader title="Результат (v2)" subtitle="Phase 4A — End-to-End DOCX Export" />
      <div className="card space-y-4 p-6 text-sm text-ink-300">
        {loading && (
          <div className="flex items-center gap-2 text-ink-400">
            <Spinner className="h-5 w-5" />
            Загрузка документа…
          </div>
        )}
        {error && <p className="text-red-400">{error}</p>}
        {downloadUrl ? (
          <>
            <a
              href={downloadUrl}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-white hover:bg-brand-500"
            >
              <Download className="h-4 w-4" />
              Скачать DOCX
            </a>
            {meta && (
              <ul className="list-inside list-disc text-ink-400">
                <li>Слов: {meta.words}</li>
                <li>Источников: {meta.refs}</li>
                <li>Размер: {(meta.bytes / 1024).toFixed(1)} KB</li>
              </ul>
            )}
          </>
        ) : (
          !loading && <p className="text-ink-400">Документ ещё не готов. Запустите pipeline или дождитесь завершения.</p>
        )}
        {id && (
          <Link to={`/generate/v2/${id}/pipeline`} className="text-brand-400 hover:underline">
            Pipeline Monitor
          </Link>
        )}
      </div>
    </div>
  );
}
