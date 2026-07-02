import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Save, KeyRound, Bot, Sliders, AlertCircle, CheckCircle2 } from "lucide-react";
import { api, apiError } from "../lib/api";
import type { SettingItem } from "../lib/types";
import { PageHeader, Spinner } from "../components/common";

export default function Settings() {
  const [items, setItems] = useState<SettingItem[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    api
      .get<{ settings: SettingItem[] }>("/settings")
      .then((r) => {
        setItems(r.data.settings);
        const v: Record<string, string> = {};
        for (const s of r.data.settings) {
          if (s.key.startsWith("antiplagiat_")) continue;
          v[s.key] = s.encrypted ? "" : s.value;
        }
        setValues(v);
      })
      .finally(() => setLoading(false));
  }, []);

  function get(key: string) {
    return values[key] ?? "";
  }
  function set(key: string, val: string) {
    setValues((v) => ({ ...v, [key]: val }));
  }
  function meta(key: string) {
    return items.find((i) => i.key === key);
  }

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      const payload: Record<string, string> = {};
      for (const [k, val] of Object.entries(values)) {
        const m = meta(k);
        if (m?.encrypted && val === "") continue;
        payload[k] = val;
      }
      const r = await api.put<{ settings: SettingItem[] }>("/settings", {
        settings: payload,
      });
      setItems(r.data.settings);
      setMsg({ type: "ok", text: "Настройки сохранены" });
    } catch (e) {
      setMsg({ type: "err", text: apiError(e) });
    } finally {
      setSaving(false);
    }
  }

  if (loading)
    return (
      <div className="flex justify-center py-20">
        <Spinner className="h-8 w-8 text-brand-400" />
      </div>
    );

  return (
    <div>
      <PageHeader
        title="Настройки системы"
        subtitle="OpenRouter и параметры проверки plagiat.neeklo.ru"
        action={
          <button className="btn-primary" onClick={save} disabled={saving}>
            {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            Сохранить
          </button>
        }
      />

      {msg && (
        <div
          className={`mb-5 flex items-center gap-2 rounded-xl px-4 py-3 text-sm ${
            msg.type === "ok" ? "bg-emerald-500/10 text-emerald-300" : "bg-red-500/10 text-red-300"
          }`}
        >
          {msg.type === "ok" ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          {msg.text}
        </div>
      )}

      <div className="space-y-5">
        <Section icon={Sliders} title="Проверка и рерайт">
          <p className="mb-4 text-sm text-ink-400">
            Сервис использует собственный движок + анализ через OpenRouter. Внешний Antiplagiat не
            подключается.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Целевая уникальность, %">
              <input
                className="input"
                type="number"
                value={get("target_uniqueness")}
                onChange={(e) => set("target_uniqueness", e.target.value)}
              />
            </Field>
            <Field label="Доп. проходы рерайта">
              <input
                className="input"
                type="number"
                value={get("rewrite_max_iterations")}
                onChange={(e) => set("rewrite_max_iterations", e.target.value)}
              />
            </Field>
          </div>
        </Section>

        <Section icon={Bot} title="OpenRouter">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Модель">
              <input
                className="input"
                value={get("openrouter_model")}
                onChange={(e) => set("openrouter_model", e.target.value)}
                placeholder="deepseek/deepseek-chat"
              />
            </Field>
            <SecretField
              label="API-ключ OpenRouter"
              hasValue={meta("openrouter_api_key")?.hasValue}
              value={get("openrouter_api_key")}
              onChange={(v) => set("openrouter_api_key", v)}
            />
          </div>
        </Section>

        <Section icon={KeyRound} title="Промпты рерайтинга">
          <Field label="Режим 1 — Повышение уникальности">
            <textarea
              className="input min-h-[140px] font-mono text-xs"
              value={get("prompt_uniqueness")}
              onChange={(e) => set("prompt_uniqueness", e.target.value)}
            />
          </Field>
          <Field label="Режим 2 — Удаление AI-контента">
            <textarea
              className="input min-h-[140px] font-mono text-xs"
              value={get("prompt_deai")}
              onChange={(e) => set("prompt_deai", e.target.value)}
            />
          </Field>
        </Section>
      </div>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Bot;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center gap-2">
        <Icon className="h-5 w-5 text-brand-300" />
        <h2 className="text-lg font-bold">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-ink-300">{label}</span>
      {children}
    </label>
  );
}

function SecretField({
  label,
  hasValue,
  value,
  onChange,
}: {
  label: string;
  hasValue?: boolean;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <input
        className="input"
        type="password"
        placeholder={hasValue ? "••••••••  (оставьте пустым, чтобы не менять)" : "Введите ключ"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}
