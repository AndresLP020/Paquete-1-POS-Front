"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { getVentas, type Venta } from "@/lib/api";
import {
  IconRefresh,
  IconDownload,
  IconBarChart,
  IconCart,
  IconDollar,
  IconWarning,
  IconTrendingUp,
  IconCheck,
  IconInfo,
} from "@/components/icons";

type Period = "hoy" | "semana" | "mes" | "año" | "personalizado";

function getPeriodRange(period: Period, customDesde: string, customHasta: string): { desde: string; hasta: string } {
  const now = new Date();
  const toISO = (d: Date) => d.toISOString().slice(0, 10);

  if (period === "personalizado" && customDesde && customHasta) {
    return { desde: customDesde, hasta: customHasta };
  }

  const start = new Date(now);
  const end = new Date(now);

  if (period === "hoy") {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (period === "semana") {
    const day = start.getDay();
    const diff = start.getDate() - day + (day === 0 ? -6 : 1);
    start.setDate(diff);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (period === "mes") {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    end.setMonth(end.getMonth() + 1, 0);
    end.setHours(23, 59, 59, 999);
  } else if (period === "año") {
    start.setMonth(0, 1);
    start.setHours(0, 0, 0, 0);
    end.setMonth(11, 31);
    end.setHours(23, 59, 59, 999);
  }

  return { desde: toISO(start), hasta: toISO(end) };
}

function formatPeriodLabel(desde: string, hasta: string): string {
  const d = new Date(desde);
  const h = new Date(hasta);
  return `${d.toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" })} - ${h.toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" })}`;
}

export default function ReportesPage() {
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>("año");
  const [customDesde, setCustomDesde] = useState("");
  const [customHasta, setCustomHasta] = useState("");
  const [reportGeneratedAt, setReportGeneratedAt] = useState<Date>(new Date());

  const { desde, hasta } = useMemo(
    () => getPeriodRange(period, customDesde, customHasta),
    [period, customDesde, customHasta]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getVentas(desde, hasta);
      setVentas(data);
      setReportGeneratedAt(new Date());
    } catch (e) {
      setVentas([]);
      setError(e instanceof Error ? e.message : "Error al cargar reportes");
    } finally {
      setLoading(false);
    }
  }, [desde, hasta]);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const transacciones = ventas.length;
    const ventasBrutas = ventas.reduce((s, v) => s + v.total, 0);
    const costosDirectos = ventas.reduce((s, v) => {
      return (
        s +
        v.items.reduce((sum, i) => sum + (i.cost ?? 0) * i.quantity, 0)
      );
    }, 0);
    const gananciaBruta = ventasBrutas - costosDirectos;
    const gananciaNeta = gananciaBruta;
    const ventaPromedio = transacciones > 0 ? ventasBrutas / transacciones : 0;

    return {
      transacciones,
      ventasBrutas,
      costosDirectos,
      gananciaBruta,
      gananciaNeta,
      ventaPromedio,
    };
  }, [ventas]);

  const exportReport = () => {
    const lines = [
      "Reporte de ventas",
      `Período: ${formatPeriodLabel(desde, hasta)}`,
      "",
      `Transacciones,${stats.transacciones}`,
      `Ventas brutas,$${stats.ventasBrutas.toFixed(2)}`,
      `Costos directos,$${stats.costosDirectos.toFixed(2)}`,
      `Ganancia bruta,$${stats.gananciaBruta.toFixed(2)}`,
      `Ganancia neta,$${stats.gananciaNeta.toFixed(2)}`,
      `Venta promedio,$${stats.ventaPromedio.toFixed(2)}`,
    ];
    const blob = new Blob(["\ufeff" + lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reporte-${desde}-${hasta}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const periodButtons: { key: Period; label: string }[] = [
    { key: "hoy", label: "Hoy" },
    { key: "semana", label: "Esta Semana" },
    { key: "mes", label: "Este Mes" },
    { key: "año", label: "Este Año" },
    { key: "personalizado", label: "+ Personalizado" },
  ];

  return (
    <div className="p-8 text-white">
      <header className="flex flex-col gap-2 mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white">Reportes</h1>
            <IconBarChart className="h-6 w-6 text-emerald-400" />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-sm text-slate-300 hover:bg-slate-700"
            >
              <IconRefresh className="h-4 w-4" />
              Actualizar
            </button>
            <button
              type="button"
              onClick={exportReport}
              className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600"
            >
              <IconDownload className="h-4 w-4" />
              Exportar reporte
            </button>
            <a
              href="/reportes"
              className="rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-sm text-slate-300 hover:bg-slate-700"
            >
              Ver historial
            </a>
          </div>
        </div>
        <p className="text-slate-400 text-sm">
          Análisis financiero y ventas • Período: {formatPeriodLabel(desde, hasta)}
        </p>

        <div className="flex flex-wrap items-center gap-2 mt-2">
          {periodButtons.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                period === key
                  ? "bg-emerald-500 text-white"
                  : "bg-slate-700/80 text-slate-300 hover:bg-slate-600"
              }`}
            >
              {label}
            </button>
          ))}
          {period === "personalizado" && (
            <div className="flex items-center gap-2 ml-2">
              <input
                type="date"
                value={customDesde}
                onChange={(e) => setCustomDesde(e.target.value)}
                className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-white text-sm"
              />
              <span className="text-slate-500">-</span>
              <input
                type="date"
                value={customHasta}
                onChange={(e) => setCustomHasta(e.target.value)}
                className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-white text-sm"
              />
              <button
                type="button"
                onClick={load}
                className="rounded-lg bg-slate-600 px-3 py-2 text-sm hover:bg-slate-500"
              >
                Aplicar
              </button>
            </div>
          )}
        </div>
      </header>

      {error && (
        <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-200 flex items-center justify-between gap-4">
          <p>{error}</p>
          <button
            type="button"
            onClick={load}
            className="rounded-lg bg-red-500/30 px-3 py-1.5 text-sm hover:bg-red-500/50"
          >
            Reintentar
          </button>
        </div>
      )}

      {loading ? (
        <div className="text-slate-400 py-12">Cargando reporte…</div>
      ) : (
        <>
          <div className="rounded-t-lg bg-emerald-600 px-5 py-2">
            <p className="text-sm font-semibold uppercase tracking-wider text-white">
              Resumen ejecutivo
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-b-lg border border-t-0 border-slate-600 bg-slate-800/80 px-5 py-4">
            <p className="text-slate-200">
              <span className="font-medium text-white">{stats.transacciones}</span> transacciones
              {" • "}
              Ingresos{" "}
              <span className="font-bold text-emerald-400">
                ${stats.ventasBrutas.toFixed(2)}
              </span>
              {" • "}
              Ganancia neta{" "}
              <span className="font-bold text-emerald-400">
                ${stats.gananciaNeta.toFixed(2)}
              </span>
            </p>
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <IconInfo className="h-4 w-4" />
              Reporte generado el{" "}
              {reportGeneratedAt.toLocaleDateString("es-MX", {
                day: "2-digit",
                month: "long",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8">
            <div className="rounded-xl border border-slate-600 bg-slate-800/80 p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/20 text-blue-400">
                  <IconCart className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Transacciones
                </p>
              </div>
              <p className="text-2xl font-bold text-white">{stats.transacciones}</p>
              <p className="text-sm text-slate-500">Total ventas</p>
            </div>

            <div className="rounded-xl border border-slate-600 bg-slate-800/80 p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                  <IconDollar className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Ventas brutas
                </p>
              </div>
              <p className="text-2xl font-bold text-emerald-400">
                ${stats.ventasBrutas.toFixed(2)}
              </p>
              <p className="text-sm text-slate-500">Ingresos totales</p>
            </div>

            <div className="rounded-xl border border-slate-600 bg-slate-800/80 p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-500/20 text-red-400">
                  <IconDollar className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Costos directos
                </p>
              </div>
              <p className="text-2xl font-bold text-red-400">
                ${stats.costosDirectos.toFixed(2)}
              </p>
              <p className="text-sm text-slate-500">Costo de productos</p>
            </div>

            <div className="rounded-xl border border-slate-600 bg-slate-800/80 p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-500/20 text-violet-400">
                  <IconBarChart className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Ingresos - Costos
                </p>
              </div>
              <p className="text-2xl font-bold text-white">
                ${stats.gananciaBruta.toFixed(2)}
              </p>
              <p className="text-sm text-slate-500">Ganancia bruta</p>
            </div>

            <div className="rounded-xl border border-slate-600 bg-slate-800/80 p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                  <IconCheck className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 leading-tight">
                  Ingresos - Costo ventas - Gastos admin - Nóminas
                </p>
              </div>
              <p className="text-2xl font-bold text-emerald-400">
                ${stats.gananciaNeta.toFixed(2)}
              </p>
              <p className="text-sm text-slate-500">
                Ganancia neta (misma fórmula en todos los apartados)
              </p>
            </div>

            <div className="rounded-xl border border-slate-600 bg-slate-800/80 p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-500/20 text-blue-400">
                  <IconTrendingUp className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Por transacción
                </p>
              </div>
              <p className="text-2xl font-bold text-white">
                ${stats.ventaPromedio.toFixed(2)}
              </p>
              <p className="text-sm text-slate-500">Venta promedio</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
