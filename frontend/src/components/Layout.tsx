import { NavLink, useLocation, useNavigate } from "react-router-dom";
import type { ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ListChecks,
  Settings,
  Users,
  BarChart3,
  LogOut,
  ShieldCheck,
  FileSearch,
} from "lucide-react";
import { useAuth } from "../lib/auth";
import clsx from "clsx";

const nav = [
  { to: "/", label: "Проверка работы", icon: FileSearch, end: true },
  { to: "/orders", label: "Отчеты", icon: ListChecks },
  { to: "/stats", label: "Статистика", icon: BarChart3, admin: true },
  { to: "/users", label: "Пользователи", icon: Users, admin: true },
  { to: "/settings", label: "Настройки", icon: Settings, admin: true },
];

export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="flex min-h-screen">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-white/5 bg-ink-900/50 p-4 backdrop-blur-xl lg:flex">
        <motion.button
          onClick={() => navigate("/")}
          className="mb-8 flex items-center gap-3 px-2 pt-2 text-left"
          whileHover={{ x: 2 }}
        >
          <motion.div
            className="flex h-10 w-10 items-center justify-center rounded-xl shadow-glow"
            style={{ backgroundImage: "linear-gradient(135deg,#3563ff,#1d40f5 55%,#6d39ff)" }}
            whileHover={{ rotate: 8, scale: 1.06 }}
            transition={{ type: "spring", stiffness: 300, damping: 12 }}
          >
            <ShieldCheck className="h-6 w-6 text-white" />
          </motion.div>
          <div>
            <div className="text-sm font-extrabold leading-tight text-gradient">Антиплагиат</div>
            <div className="text-xs text-ink-400">собственный сервис</div>
          </div>
        </motion.button>

        <nav className="flex flex-1 flex-col gap-1">
          {nav
            .filter((n) => !n.admin || user?.role === "admin")
            .map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  clsx(
                    "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                    isActive
                      ? "text-brand-100"
                      : "text-ink-300 hover:bg-white/5 hover:text-ink-100"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 -z-10 rounded-xl border border-brand-500/30 bg-brand-600/20"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      />
                    )}
                    <n.icon className="h-[18px] w-[18px] transition-transform group-hover:scale-110" />
                    {n.label}
                  </>
                )}
              </NavLink>
            ))}
        </nav>

        <div className="mt-auto rounded-xl border border-white/5 bg-ink-950/50 p-3">
          <div className="truncate text-sm font-semibold">{user?.name}</div>
          <div className="mb-2 truncate text-xs text-ink-400">{user?.email}</div>
          <div className="flex items-center justify-between">
            <span className="chip bg-white/5 text-ink-300">
              {user?.role === "admin" ? "Администратор" : "Оператор"}
            </span>
            <button
              onClick={logout}
              className="flex items-center gap-1 text-xs text-ink-400 transition hover:text-red-300"
            >
              <LogOut className="h-4 w-4" /> Выйти
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 lg:ml-64">
        <div className="mx-auto max-w-6xl px-5 py-8 lg:px-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
