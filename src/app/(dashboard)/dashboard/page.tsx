"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  getDashboardStats,
  getVentas,
  type DashboardStats,
  type Venta,
} from "@/lib/api";
import { IconCube, IconCart, IconWarning, IconRefresh, IconDocument } from "@/components/icons";

const formatDate = (date: Date) => {
  return date.toLocaleDateString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const formatDateShort = (s: string) => {
  const d = new Date(s);
  return d.toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    setLoading(true);
    Promise.all([getDashboardStats(), getVentas()])
      .then(([s, v]) => {
        setStats(s);
        setVentas(v.slice(0, 50));
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Error al cargar estadísticas"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="p-8">
        <div className="text-slate-400">Cargando…</div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="p-8">
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-red-200 max-w-xl">
          <p className="font-medium">{error || "No se pudieron cargar los datos."}</p>
          <button
            type="button"
            onClick={load}
            className="mt-4 rounded-lg bg-red-500/30 px-4 py-2 text-sm font-medium hover:bg-red-500/50"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  // Productos más vendidos: agregar por nombre de producto desde ventas
  const productSales: Record<string, { quantity: number; total: number }> = {};
  ventas.forEach((v) => {
    v.items.forEach((item) => {
      const key = item.name;
      if (!productSales[key]) productSales[key] = { quantity: 0, total: 0 };
      productSales[key].quantity += item.quantity;
      productSales[key].total += item.subtotal;
    });
  });
  const topProducts = Object.entries(productSales)
    .map(([name, data]) => ({ name, ...data }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 8);

  const recentVentas = ventas.slice(0, 8);

  return (
    <div className="p-8">
      <header className="flex flex-col gap-1 mb-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={load}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-700/60 hover:text-white"
            >
              <IconRefresh className="h-4 w-4" />
              Actualizar
            </button>
            <Link
              href="/reportes"
              className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600"
            >
              <IconDocument className="h-4 w-4" />
              Historial
            </Link>
          </div>
        </div>
        <p className="text-slate-400 text-sm capitalize">{formatDate(new Date())}</p>
      </header>

      <div className="grid gap-6 sm:grid-cols-3 mb-8">
        <div className="rounded-xl border border-slate-700/80 bg-slate-800/80 p-6 flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
            <IconCube className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm text-slate-400">Productos activos</p>
            <p className="text-2xl font-bold text-white">{stats.totalProductos}</p>
          </div>
        </div>
        <div className="rounded-xl border border-slate-700/80 bg-slate-800/80 p-6 flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-500/20 text-blue-400">
            <IconCart className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm text-slate-400">Transacciones hoy</p>
            <p className="text-2xl font-bold text-white">{stats.ventasHoy}</p>
          </div>
        </div>
        <div className="rounded-xl border border-slate-700/80 bg-slate-800/80 p-6 flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
            <IconWarning className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm text-slate-400">Stock bajo</p>
            <p className="text-2xl font-bold text-white">{stats.productosBajos}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-700/80 bg-slate-800/80 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-700/80 px-5 py-4">
            <h2 className="font-semibold text-white">Ventas recientes</h2>
            <Link
              href="/reportes"
              className="text-sm text-emerald-400 hover:text-emerald-300"
            >
              Ver todas →
            </Link>
          </div>
          <div className="divide-y divide-slate-700/80">
            {recentVentas.length === 0 ? (
              <div className="px-5 py-8 text-center text-slate-500 text-sm">
                No hay ventas recientes
              </div>
            ) : (
              recentVentas.map((v, i) => (
                <div
                  key={v._id}
                  className="flex items-center justify-between px-5 py-3 hover:bg-slate-700/30"
                >
                  <span className="text-slate-300 text-sm">
                    #{i + 1} · {formatDateShort(v.createdAt)}
                  </span>
                  <span className="font-medium text-emerald-400">
                    ${v.total.toFixed(2)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/80 bg-slate-800/80 overflow-hidden">
          <div className="border-b border-slate-700/80 px-5 py-4">
            <h2 className="font-semibold text-white">Productos más vendidos</h2>
            <p className="text-xs text-slate-500 mt-0.5">Por cantidad vendida</p>
          </div>
          <div className="divide-y divide-slate-700/80">
            {topProducts.length === 0 ? (
              <div className="px-5 py-8 text-center text-slate-500 text-sm">
                Sin datos de ventas aún
              </div>
            ) : (
              topProducts.map((p, i) => (
                <div
                  key={p.name}
                  className="flex items-center gap-4 px-5 py-3 hover:bg-slate-700/30"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-sm font-bold text-emerald-400">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-white truncate">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      {p.quantity} vendidos
                    </p>
                  </div>
                  <span className="font-medium text-emerald-400 shrink-0">
                    ${p.total.toFixed(2)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
