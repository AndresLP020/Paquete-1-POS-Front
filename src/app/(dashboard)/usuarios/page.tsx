"use client";

import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import {
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  type User,
} from "@/lib/api";

export default function UsuariosPage() {
  const { user: currentUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [modal, setModal] = useState<"cerrado" | "nuevo" | User>("cerrado");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    username: "",
    password: "",
    role: "cajero" as "admin" | "cajero",
  });

  useEffect(() => {
    if (authLoading) return;
    if (!currentUser || currentUser.role !== "admin") {
      router.replace("/dashboard");
      return;
    }
  }, [currentUser, authLoading, router]);

  const load = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const data = await getUsers();
      setUsers(data);
    } catch (e) {
      setMessage({
        type: "error",
        text: e instanceof Error ? e.message : "Error al cargar usuarios",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser?.role === "admin") load();
  }, [currentUser?.role, load]);

  const showMessage = (type: "ok" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const openNew = () => {
    setForm({ name: "", username: "", password: "", role: "cajero" });
    setModal("nuevo");
  };

  const openEdit = (u: User) => {
    setForm({ name: u.name, username: u.username, password: "", role: u.role });
    setModal(u);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const username = form.username.trim();
    if (!name || !username) {
      showMessage("error", "Nombre y usuario son requeridos.");
      return;
    }
    if (modal === "nuevo" && form.password.length < 6) {
      showMessage("error", "La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    setSaving(true);
    try {
      if (modal === "nuevo") {
        await createUser({
          name,
          username,
          password: form.password,
          role: form.role,
        });
        showMessage("ok", "Usuario creado");
      } else if (typeof modal === "object") {
        await updateUser(modal._id, {
          name,
          username,
          role: form.role,
          ...(form.password ? { password: form.password } : {}),
        });
        showMessage("ok", "Usuario actualizado");
      }
      setModal("cerrado");
      load();
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (id === currentUser?._id) {
      showMessage("error", "No puedes eliminar tu propio usuario.");
      return;
    }
    if (!confirm("¿Eliminar este usuario?")) return;
    try {
      await deleteUser(id);
      showMessage("ok", "Usuario eliminado");
      load();
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Error al eliminar");
    }
  };

  if (authLoading || (currentUser && currentUser.role !== "admin")) {
    return (
      <div className="p-8 text-white/70">
        {authLoading ? "Cargando…" : "Redirigiendo…"}
      </div>
    );
  }

  return (
    <div className="p-8 text-white">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Usuarios</h1>
        <button
          type="button"
          onClick={openNew}
          className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-500"
        >
          Nuevo usuario
        </button>
      </div>

      {message && (
        <div
          className={`mb-4 rounded-lg px-4 py-2 text-sm flex items-center justify-between gap-4 ${
            message.type === "ok" ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
          }`}
        >
          <span>{message.text}</span>
          {message.type === "error" && (
            <button type="button" onClick={load} className="rounded bg-white/20 px-2 py-1 text-xs hover:bg-white/30">
              Reintentar
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="text-white/70">Cargando…</div>
      ) : (
        <div className="rounded-xl border border-white/10 overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-800/80 text-left text-sm text-white/80">
              <tr>
                <th className="p-3">Nombre</th>
                <th className="p-3">Usuario</th>
                <th className="p-3">Rol</th>
                <th className="p-3 w-28">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-white/5">
                  <td className="p-3 font-medium">{u.name}</td>
                  <td className="p-3 text-white/80">{u.username}</td>
                  <td className="p-3">
                    <span className={u.role === "admin" ? "text-amber-400" : "text-white/70"}>
                      {u.role}
                    </span>
                  </td>
                  <td className="p-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(u)}
                      className="rounded bg-white/10 px-2 py-1 text-sm hover:bg-white/20"
                    >
                      Editar
                    </button>
                    {u._id !== currentUser?._id && (
                      <button
                        type="button"
                        onClick={() => handleDelete(u._id)}
                        className="rounded bg-red-500/20 px-2 py-1 text-sm text-red-300 hover:bg-red-500/30"
                      >
                        Eliminar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal !== "cerrado" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-800 p-6">
            <h2 className="text-lg font-bold text-white mb-4">
              {modal === "nuevo" ? "Nuevo usuario" : "Editar usuario"}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-white/70 mb-1">Nombre *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-white/70 mb-1">Usuario *</label>
                <input
                  type="text"
                  value={form.username}
                  onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                  className="w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-white/70 mb-1">
                  Contraseña {modal === "nuevo" ? "*" : "(dejar en blanco para no cambiar)"}
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  className="w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-white"
                  minLength={6}
                  required={modal === "nuevo"}
                />
              </div>
              <div>
                <label className="block text-sm text-white/70 mb-1">Rol</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as "admin" | "cajero" }))}
                  className="w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-white"
                >
                  <option value="cajero">Cajero</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModal("cerrado")}
                  className="rounded-lg border border-white/20 px-4 py-2 text-white hover:bg-white/10"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {saving ? "Guardando…" : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
