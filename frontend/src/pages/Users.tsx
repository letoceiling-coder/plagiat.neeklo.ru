import { useEffect, useState } from "react";
import { UserPlus, Trash2, Shield, User as UserIcon } from "lucide-react";
import { api, apiError } from "../lib/api";
import type { User } from "../lib/types";
import { PageHeader, Spinner } from "../components/common";
import { useAuth } from "../lib/auth";
import { formatDate } from "../lib/format";

export default function UsersPage() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "operator" as "admin" | "operator",
  });
  const [creating, setCreating] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const r = await api.get<{ users: User[] }>("/users");
      setUsers(r.data.users);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError("");
    try {
      await api.post("/users", form);
      setForm({ name: "", email: "", password: "", role: "operator" });
      await load();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setCreating(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Удалить пользователя?")) return;
    try {
      await api.delete(`/users/${id}`);
      await load();
    } catch (err) {
      setError(apiError(err));
    }
  }

  async function changeRole(u: User, role: "admin" | "operator") {
    await api.put(`/users/${u.id}`, { role });
    await load();
  }

  return (
    <div>
      <PageHeader title="Пользователи" subtitle="Операторы и администраторы внутренней команды" />

      <div className="card mb-6 p-5">
        <h2 className="mb-4 text-base font-bold">Добавить пользователя</h2>
        <form onSubmit={create} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            className="input"
            placeholder="Имя"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <input
            className="input"
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
          <input
            className="input"
            type="password"
            placeholder="Пароль (мин. 6)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
          <select
            className="input"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value as "admin" | "operator" })}
          >
            <option value="operator">Оператор</option>
            <option value="admin">Администратор</option>
          </select>
          <button className="btn-primary" disabled={creating}>
            {creating ? <Spinner className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            Добавить
          </button>
        </form>
        {error && <div className="mt-3 text-sm text-red-300">{error}</div>}
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left text-xs uppercase tracking-wide text-ink-400">
              <th className="px-4 py-3 font-semibold">Имя</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Роль</th>
              <th className="px-4 py-3 font-semibold">Создан</th>
              <th className="px-4 py-3 text-right font-semibold">Действия</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={5} className="py-10 text-center">
                  <Spinner className="mx-auto h-6 w-6 text-brand-400" />
                </td>
              </tr>
            )}
            {!loading &&
              users.map((u) => (
                <tr key={u.id} className="border-b border-white/5 last:border-0 hover:bg-white/[0.02]">
                  <td className="px-4 py-3 font-medium">{u.name}</td>
                  <td className="px-4 py-3 text-ink-300">{u.email}</td>
                  <td className="px-4 py-3">
                    <select
                      className="rounded-lg border border-white/10 bg-ink-950/60 px-2 py-1 text-xs"
                      value={u.role}
                      disabled={u.id === me?.id}
                      onChange={(e) => changeRole(u, e.target.value as "admin" | "operator")}
                    >
                      <option value="operator">Оператор</option>
                      <option value="admin">Администратор</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-ink-400">
                    {u.createdAt ? formatDate(u.createdAt) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span className="mr-2 inline-flex items-center gap-1 text-xs text-ink-500">
                      {u.role === "admin" ? (
                        <Shield className="h-3.5 w-3.5" />
                      ) : (
                        <UserIcon className="h-3.5 w-3.5" />
                      )}
                    </span>
                    {u.id !== me?.id && (
                      <button
                        className="rounded-lg p-1.5 text-ink-400 hover:bg-red-500/10 hover:text-red-300"
                        onClick={() => remove(u.id)}
                        title="Удалить"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
