"use client";

import { useEffect, useState, useMemo } from "react";
import {
  getSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  getSupplierMovements,
  createSupplierMovement,
  getProducts,
  type Supplier,
  type SupplierMovement,
} from "@/lib/api";
import { IconSearch, IconPlus, IconPencil, IconTrash, IconClose } from "@/components/icons";

function formatearMoneda(n: number): string {
  return n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function ProveedoresPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<{ _id: string; supplierId?: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [search, setSearch] = useState("");
  const [modalForm, setModalForm] = useState<"cerrado" | "nuevo" | Supplier>("cerrado");
  const [modalCuenta, setModalCuenta] = useState<Supplier | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "" });

  const [movements, setMovements] = useState<SupplierMovement[]>([]);
  const [loadingMovements, setLoadingMovements] = useState(false);
  const [movementForm, setMovementForm] = useState({
    type: "deuda" as "deuda" | "pago",
    amount: "",
    date: new Date().toISOString().slice(0, 10),
    description: "",
  });
  const [montoDisplay, setMontoDisplay] = useState("");
  const [savingMovement, setSavingMovement] = useState(false);

  const load = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const [s, p] = await Promise.all([getSuppliers(), getProducts()]);
      setSuppliers(s);
      setProducts(p);
    } catch (e) {
      setMessage({
        type: "error",
        text: e instanceof Error ? e.message : "Error al cargar proveedores",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!modalCuenta) return;
    setLoadingMovements(true);
    setMovementForm((f) => ({ ...f, amount: "", date: new Date().toISOString().slice(0, 10), description: "" }));
    setMontoDisplay("");
    getSupplierMovements(modalCuenta._id)
      .then(setMovements)
      .catch(() => setMovements([]))
      .finally(() => setLoadingMovements(false));
  }, [modalCuenta]);

  const filtered = useMemo(() => {
    if (!search.trim()) return suppliers;
    const q = search.toLowerCase().trim();
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.phone && s.phone.includes(q)) ||
        (s.email && s.email.toLowerCase().includes(q))
    );
  }, [suppliers, search]);

  const productCountBySupplier = useMemo(() => {
    const map: Record<string, number> = {};
    products.forEach((p) => {
      if (p.supplierId) {
        map[p.supplierId] = (map[p.supplierId] || 0) + 1;
      }
    });
    return map;
  }, [products]);

  const showMessage = (type: "ok" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const openNew = () => {
    setForm({ name: "", phone: "", email: "", address: "" });
    setModalForm("nuevo");
  };

  const openEdit = (s: Supplier) => {
    setForm({
      name: s.name,
      phone: s.phone || "",
      email: s.email || "",
      address: s.address || "",
    });
    setModalForm(s);
  };

  const handleSubmitSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) {
      showMessage("error", "El nombre es obligatorio.");
      return;
    }
    setSaving(true);
    try {
      if (modalForm === "nuevo") {
        await createSupplier({
          name,
          phone: form.phone.trim() || undefined,
          email: form.email.trim() || undefined,
          address: form.address.trim() || undefined,
        });
        showMessage("ok", "Proveedor creado");
      } else if (typeof modalForm === "object" && modalForm && "_id" in modalForm) {
        await updateSupplier(modalForm._id, {
          name,
          phone: form.phone.trim() || undefined,
          email: form.email.trim() || undefined,
          address: form.address.trim() || undefined,
        });
        showMessage("ok", "Proveedor actualizado");
      }
      setModalForm("cerrado");
      load();
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar este proveedor?")) return;
    try {
      await deleteSupplier(id);
      showMessage("ok", "Proveedor eliminado");
      if (modalCuenta?._id === id) setModalCuenta(null);
      load();
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Error al eliminar");
    }
  };

  const totals = useMemo(() => {
    if (!modalCuenta) return { deuda: 0, pago: 0, saldo: 0 };
    let deuda = 0,
      pago = 0;
    movements.forEach((m) => {
      if (m.type === "deuda") deuda += m.amount;
      else pago += m.amount;
    });
    return { deuda, pago, saldo: deuda - pago };
  }, [modalCuenta, movements]);

  const handleSubmitMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalCuenta) return;
    const rawAmount = movementForm.amount.replace(/,/g, "").trim();
    const amount = parseFloat(rawAmount);
    if (isNaN(amount) || amount <= 0) {
      showMessage("error", "Ingresa un monto válido.");
      return;
    }
    setSavingMovement(true);
    try {
      await createSupplierMovement(modalCuenta._id, {
        type: movementForm.type,
        amount,
        date: movementForm.date || new Date().toISOString().slice(0, 10),
        description: movementForm.description.trim() || undefined,
      });
      setMovementForm((f) => ({ ...f, amount: "", description: "" }));
      setMontoDisplay("");
      const list = await getSupplierMovements(modalCuenta._id);
      setMovements(list);
      showMessage("ok", "Movimiento registrado");
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Error al registrar movimiento");
    } finally {
      setSavingMovement(false);
    }
  };

  const formatDate = (d: string) => {
    try {
      const date = new Date(d);
      return date.toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch {
      return d;
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Proveedores</h1>
          <p className="text-slate-400 text-sm mt-1">
            Quienes surten tus productos. Asigna un proveedor al crear o editar cada producto.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-600 shrink-0"
        >
          <IconPlus className="h-5 w-5" />
          Nuevo proveedor
        </button>
      </div>

      {message && (
        <div
          className={`mb-4 rounded-lg px-4 py-2 text-sm ${
            message.type === "ok" ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="relative mb-6">
        <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre, teléfono o email..."
          className="w-full rounded-xl border border-slate-600 bg-slate-800 pl-10 pr-4 py-2.5 text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {loading ? (
        <div className="text-slate-400 py-12 text-center">Cargando proveedores…</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((s) => (
              <SupplierCard
                key={s._id}
                supplier={s}
                productCount={productCountBySupplier[s._id] ?? 0}
                onEdit={() => openEdit(s)}
                onDelete={() => handleDelete(s._id)}
                onVerDeuda={() => setModalCuenta(s)}
              />
            ))}
        </div>
      )}

      {filtered.length === 0 && !loading && (
        <div className="py-12 text-center text-slate-500">
          No hay proveedores. Agrega uno con &quot;Nuevo proveedor&quot;.
        </div>
      )}

      {modalForm !== "cerrado" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-600 bg-slate-800 p-6">
            <h2 className="text-xl font-bold text-white mb-6">
              {modalForm === "nuevo" ? "Nuevo proveedor" : "Editar proveedor"}
            </h2>
            <form onSubmit={handleSubmitSupplier} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Nombre *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Teléfono</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Dirección</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-3 pt-4 border-t border-slate-600">
                <button
                  type="button"
                  onClick={() => setModalForm("cerrado")}
                  className="rounded-lg border border-slate-600 px-5 py-2.5 text-white hover:bg-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-500 px-5 py-2.5 font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  {saving ? "Guardando…" : modalForm === "nuevo" ? "Agregar" : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalCuenta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
          onClick={() => setModalCuenta(null)}
        >
          <div
            className="bg-slate-800 rounded-2xl border border-slate-700 shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-700 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-lg font-semibold text-white">Cuenta con proveedor</h2>
                <p className="text-slate-400 text-sm">{modalCuenta.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalCuenta(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700"
                aria-label="Cerrar"
              >
                <IconClose className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-3 border-b border-slate-700 bg-slate-900/40 flex items-center gap-6 flex-wrap">
              <div>
                <p className="text-xs text-slate-400">Saldo pendiente</p>
                <p className={`text-xl font-bold ${totals.saldo > 0 ? "text-amber-400" : "text-emerald-400"}`}>
                  {totals.saldo > 0 ? `$${formatearMoneda(totals.saldo)}` : "Sin deuda"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Total deudas</p>
                <p className="text-sm font-semibold text-amber-300">${formatearMoneda(totals.deuda)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Total pagos</p>
                <p className="text-sm font-semibold text-emerald-300">${formatearMoneda(totals.pago)}</p>
              </div>
            </div>

            <div className="flex-1 overflow-auto px-6 py-4 space-y-4">
              <div className="bg-slate-900/40 border border-slate-700 rounded-xl p-4">
                <h3 className="text-sm font-semibold text-slate-100 mb-3">Registrar movimiento</h3>
                <form onSubmit={handleSubmitMovement} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Tipo</label>
                    <select
                      value={movementForm.type}
                      onChange={(e) => setMovementForm((f) => ({ ...f, type: e.target.value as "deuda" | "pago" }))}
                      className="w-full rounded-lg bg-slate-700 border border-slate-600 px-3 py-2 text-sm text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                      <option value="deuda">Registrar deuda</option>
                      <option value="pago">Registrar pago</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Monto</label>
                    <input
                      type="text"
                      value={montoDisplay}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/,/g, "");
                        if (raw === "" || /^\d*\.?\d*$/.test(raw)) {
                          setMovementForm((f) => ({ ...f, amount: raw }));
                          setMontoDisplay(raw);
                        }
                      }}
                      onFocus={() => setMontoDisplay(movementForm.amount)}
                      onBlur={() => {
                        if (!movementForm.amount) {
                          setMontoDisplay("");
                          return;
                        }
                        const num = Number(movementForm.amount);
                        if (Number.isNaN(num) || num < 0) {
                          setMovementForm((f) => ({ ...f, amount: "" }));
                          setMontoDisplay("");
                          return;
                        }
                        setMovementForm((f) => ({ ...f, amount: String(num) }));
                        setMontoDisplay(formatearMoneda(num));
                      }}
                      className="w-full rounded-lg bg-slate-700 border border-slate-600 px-3 py-2 text-sm text-white focus:ring-2 focus:ring-blue-500 outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Fecha</label>
                    <input
                      type="date"
                      value={movementForm.date}
                      onChange={(e) => setMovementForm((f) => ({ ...f, date: e.target.value }))}
                      className="w-full rounded-lg bg-slate-700 border border-slate-600 px-3 py-2 text-sm text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <label className="block text-xs text-slate-400 mb-1">Descripción</label>
                    <input
                      type="text"
                      value={movementForm.description}
                      onChange={(e) => setMovementForm((f) => ({ ...f, description: e.target.value }))}
                      placeholder="Ej. Factura 123, abono, etc."
                      className="w-full rounded-lg bg-slate-700 border border-slate-600 px-3 py-2 text-sm text-white placeholder-slate-500 focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                  <div className="md:col-span-4 flex justify-end">
                    <button
                      type="submit"
                      disabled={savingMovement}
                      className="px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white text-sm font-semibold transition disabled:opacity-50"
                    >
                      Guardar movimiento
                    </button>
                  </div>
                </form>
              </div>

              <div className="bg-slate-900/40 border border-slate-700 rounded-xl p-4">
                <h3 className="text-sm font-semibold text-slate-100 mb-3">Historial de movimientos</h3>
                {loadingMovements ? (
                  <p className="text-slate-400 text-sm py-4">Cargando movimientos...</p>
                ) : (
                <ul className="divide-y divide-slate-600/80">
                  {movements.length === 0 ? (
                    <li className="py-4 text-slate-500 text-sm">Sin movimientos aún.</li>
                  ) : (
                    movements.map((m) => (
                      <li key={m._id} className="flex items-start justify-between gap-4 py-3 first:pt-0">
                        <div>
                          <span className={m.type === "deuda" ? "text-amber-400 font-medium" : "text-emerald-400 font-medium"}>
                            {m.type === "deuda" ? "Deuda" : "Pago"} · ${formatearMoneda(m.amount)}
                          </span>
                          {m.description && (
                            <p className="text-sm text-slate-400 mt-0.5">{m.description}</p>
                          )}
                        </div>
                        <span className="text-slate-400 text-sm shrink-0 tabular-nums">{formatDate(m.date)}</span>
                      </li>
                    ))
                  )}
                </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SupplierCard({
  supplier,
  productCount,
  onEdit,
  onDelete,
  onVerDeuda,
}: {
  supplier: Supplier;
  productCount: number;
  onEdit: () => void;
  onDelete: () => void;
  onVerDeuda: () => void;
}) {
  const [totals, setTotals] = useState({ deuda: 0, pago: 0 });
  useEffect(() => {
    getSupplierMovements(supplier._id).then((list) => {
      let deuda = 0,
        pago = 0;
      list.forEach((m) => {
        if (m.type === "deuda") deuda += m.amount;
        else pago += m.amount;
      });
      setTotals({ deuda, pago });
    }).catch(() => {});
  }, [supplier._id]);
  const saldo = totals.deuda - totals.pago;
  return (
    <div className="rounded-xl border border-slate-600 bg-slate-800/80 p-4 flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-3">
        <h3 className="font-semibold text-white text-lg">{supplier.name}</h3>
        <div className="flex gap-1 shrink-0">
          <button type="button" onClick={onEdit} className="rounded-lg bg-slate-600 p-2 text-slate-300 hover:bg-slate-500" title="Editar">
            <IconPencil className="h-4 w-4" />
          </button>
          <button type="button" onClick={onDelete} className="rounded-lg bg-red-500/20 p-2 text-red-300 hover:bg-red-500/30" title="Eliminar">
            <IconTrash className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-400 mb-2">
        <span>Deuda: <span className="text-amber-400">${totals.deuda.toFixed(2)}</span></span>
        <span>Pagos: <span className="text-emerald-400">${totals.pago.toFixed(2)}</span></span>
      </div>
      <div className="mb-3">
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${saldo > 0 ? "bg-amber-500/20 text-amber-300" : "bg-slate-500/20 text-slate-400"}`}>
          Debe: ${saldo.toFixed(2)}
        </span>
      </div>
      <div className="text-sm text-slate-400 space-y-0.5 mb-3">
        {supplier.phone && <p>Tel: {supplier.phone}</p>}
        {supplier.email && <p>{supplier.email}</p>}
        {supplier.address && <p>{supplier.address}</p>}
      </div>
      <p className="text-xs text-slate-500 mb-3">Productos que surte: {productCount}</p>
      <button type="button" onClick={onVerDeuda} className="mt-auto rounded-lg bg-blue-500/80 px-3 py-2 text-sm font-medium text-white hover:bg-blue-500">
        Ver / Registrar deuda
      </button>
    </div>
  );
}
