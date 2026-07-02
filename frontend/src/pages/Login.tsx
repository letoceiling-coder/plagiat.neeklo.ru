import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldCheck, Sparkles, Lock, Mail } from "lucide-react";
import { useAuth } from "../lib/auth";
import { apiError } from "../lib/api";
import { Spinner } from "../components/common";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      {/* Декоративные плавающие сферы */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -left-20 top-1/4 h-72 w-72 rounded-full bg-brand-600/30 blur-3xl"
        animate={{ y: [0, -30, 0], x: [0, 20, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -right-16 bottom-1/4 h-80 w-80 rounded-full bg-purple-600/20 blur-3xl"
        animate={{ y: [0, 26, 0], x: [0, -18, 0] }}
        transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
      />

      <motion.div
        className="relative w-full max-w-md"
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="mb-7 flex flex-col items-center text-center">
          <motion.div
            className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl shadow-glow"
            style={{ backgroundImage: "linear-gradient(135deg,#3563ff,#1d40f5 55%,#6d39ff)" }}
            initial={{ rotate: -8, scale: 0.8 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 12, delay: 0.1 }}
            whileHover={{ rotate: 6, scale: 1.05 }}
          >
            <ShieldCheck className="h-9 w-9 text-white" />
          </motion.div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            <span className="text-gradient">Собственный антиплагиат</span>
          </h1>
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-ink-400">
            <Sparkles className="h-3.5 w-3.5 text-brand-300" />
            Проверка оригинальности, признаков ИИ и подробный отчёт
          </p>
        </div>

        <form onSubmit={submit} className="glass space-y-4 p-7">
          <div>
            <label className="label">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <input
                className="input pl-10"
                type="email"
                placeholder="you@company.ru"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
            </div>
          </div>
          <div>
            <label className="label">Пароль</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <input
                className="input pl-10"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>
          {error && (
            <motion.div
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
              transition={{ duration: 0.4 }}
              className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300"
            >
              {error}
            </motion.div>
          )}
          <motion.button
            className="btn-primary w-full"
            disabled={loading}
            whileTap={{ scale: 0.98 }}
          >
            {loading && <Spinner className="h-4 w-4" />}
            Войти
          </motion.button>
        </form>

        <p className="mt-5 text-center text-xs text-ink-600">
          Защищённый внутренний доступ · {new Date().getFullYear()}
        </p>
      </motion.div>
    </div>
  );
}
