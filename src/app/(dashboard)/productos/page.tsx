"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  getSuppliers,
  type Product,
  type Supplier,
} from "@/lib/api";
import {
  IconList,
  IconGrid,
  IconSearch,
  IconFilter,
  IconChevronDown,
  IconDownload,
  IconUpload,
  IconArrowUp,
  IconArrowDown,
} from "@/components/icons";

const STOCK_BAJO_UMBRAL = 10;

export default function ProductosPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [modal, setModal] = useState<"cerrado" | "nuevo" | Product>("cerrado");
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<"list" | "grid">("list");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [sortBy, setSortBy] = useState<"name" | "price" | "stock">("name");
  const [sortAsc, setSortAsc] = useState(true);
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [form, setForm] = useState({
    name: "",
    barcode: "",
    category: "",
    supplierId: "",
    cost: "0.00",
    price: "0.00",
    stock: "0",
    minStock: "0",
    bulkByWeight: false,
    active: true,
  });
  const [newCategoryInput, setNewCategoryInput] = useState("");
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const [data, supp] = await Promise.all([getProducts(), getSuppliers()]);
      setProducts(data);
      setSuppliers(supp ?? []);
    } catch (e) {
      setMessage({
        type: "error",
        text: e instanceof Error ? e.message : "Error al cargar productos",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.category && set.add(p.category));
    return Array.from(set).sort();
  }, [products]);

  // Incluir la categoría actual del formulario en las opciones (ej. recién creada con "Crear")
  const categoryOptions = useMemo(() => {
    const cat = form.category.trim();
    if (cat && !categories.includes(cat)) return [cat, ...categories];
    return categories;
  }, [categories, form.category]);

  const filtered = useMemo(() => {
    let list = products.filter((p) => {
      const matchSearch =
        !search ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.barcode && p.barcode.includes(search));
      const matchCat = !categoryFilter || p.category === categoryFilter;
      const isLowStock = p.stock <= (p.minStock ?? STOCK_BAJO_UMBRAL);
      const matchLowStock = !showLowStockOnly || isLowStock;
      return matchSearch && matchCat && matchLowStock;
    });
    list = [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === "name") cmp = a.name.localeCompare(b.name);
      else if (sortBy === "price") cmp = a.price - b.price;
      else cmp = a.stock - b.stock;
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [products, search, categoryFilter, sortBy, sortAsc, showLowStockOnly]);

  const totalProductos = products.length;
  const activos = products.filter((p) => p.stock > 0).length;
  const stockBajo = products.filter((p) => p.stock <= (p.minStock ?? STOCK_BAJO_UMBRAL)).length;

  const showMessage = (type: "ok" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const openNew = () => {
    setForm({
      name: "",
      barcode: "",
      category: "",
      supplierId: "",
      cost: "0.00",
      price: "0.00",
      stock: "0",
      minStock: "0",
      bulkByWeight: false,
      active: true,
    });
    setNewCategoryInput("");
    setModal("nuevo");
  };

  const openEdit = (p: Product) => {
    setForm({
      name: p.name,
      barcode: p.barcode || "",
      category: p.category || "",
      supplierId: p.supplierId || "",
      cost: p.cost != null ? String(p.cost) : "0.00",
      price: String(p.price),
      stock: String(p.stock),
      minStock: p.minStock != null ? String(p.minStock) : "0",
      bulkByWeight: p.bulkByWeight ?? false,
      active: p.active !== false,
    });
    setNewCategoryInput("");
    setModal(p);
  };

  const addNewCategory = () => {
    const cat = newCategoryInput.trim();
    if (!cat) return;
    setForm((f) => ({ ...f, category: cat }));
    setNewCategoryInput("");
  };

  const closeModal = () => setModal("cerrado");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const price = parseFloat(form.price);
    const stock = parseInt(form.stock, 10);
    const cost = parseFloat(form.cost);
    const minStock = parseInt(form.minStock, 10);
    if (!name || isNaN(price) || price < 0 || isNaN(stock) || stock < 0) {
      showMessage("error", "Nombre, precio compra, precio venta y stock son requeridos y deben ser válidos.");
      return;
    }
    if (isNaN(cost) || cost < 0) {
      showMessage("error", "Precio compra debe ser un número mayor o igual a 0.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name,
        price,
        stock,
        barcode: form.barcode.trim() || undefined,
        category: form.category.trim() || undefined,
        supplierId: form.supplierId.trim() || undefined,
        cost: isNaN(cost) ? undefined : cost,
        minStock: isNaN(minStock) || minStock < 0 ? 0 : minStock,
        active: form.active,
        bulkByWeight: form.bulkByWeight,
      };
      if (modal === "nuevo") {
        await createProduct(payload);
        showMessage("ok", "Producto creado");
      } else if (typeof modal === "object") {
        await updateProduct(modal._id, payload);
        showMessage("ok", "Producto actualizado");
      }
      closeModal();
      load();
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar este producto?")) return;
    try {
      await deleteProduct(id);
      showMessage("ok", "Producto eliminado");
      load();
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Error al eliminar");
    }
  };

  const gananciaPercent = (p: Product) => {
    if (p.cost == null || p.cost <= 0) return null;
    return (((p.price - p.cost) / p.cost) * 100).toFixed(1);
  };

  const exportCsv = () => {
    const headers = ["Nombre", "Código", "Categoría", "Precio", "Costo", "Stock"];
    const rows = filtered.map((p) =>
      [p.name, p.barcode || "", p.category || "", p.price, p.cost ?? "", p.stock].join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "productos.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-8 text-white">
      <header className="flex flex-col gap-1 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Gestión de Productos</h1>
            <p className="text-slate-400 text-sm mt-0.5">
              {filtered.length} producto(s) encontrado(s)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setView("list")}
              className={`rounded-lg p-2 ${view === "list" ? "bg-emerald-500 text-white" : "bg-slate-700/60 text-slate-400 hover:text-white"}`}
              title="Vista lista"
            >
              <IconList className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setView("grid")}
              className={`rounded-lg p-2 ${view === "grid" ? "bg-emerald-500 text-white" : "bg-slate-700/60 text-slate-400 hover:text-white"}`}
              title="Vista cuadrícula"
            >
              <IconGrid className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={openNew}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600"
            >
              Nuevo producto
            </button>
          </div>
        </div>
      </header>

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

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="rounded-xl border border-slate-600 bg-slate-800/80 px-5 py-4">
          <p className="text-sm text-slate-400">Total productos</p>
          <p className="text-xl font-bold text-white">{totalProductos}</p>
        </div>
        <div className="rounded-xl border border-slate-600 bg-slate-800/80 px-5 py-4">
          <p className="text-sm text-slate-400">Activos</p>
          <p className="text-xl font-bold text-emerald-400">{activos}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowLowStockOnly((v) => !v)}
          className={`text-left rounded-xl border px-5 py-4 transition ${
            showLowStockOnly
              ? "border-red-500 bg-slate-800/90 ring-2 ring-red-500/30"
              : "border-slate-600 bg-slate-800/80 hover:border-red-400/80"
          }`}
        >
          <p className="text-sm text-slate-400">Stock bajo</p>
          <p className="text-xl font-bold text-red-400">{stockBajo}</p>
          <p className="mt-1 text-xs text-slate-500">
            {showLowStockOnly ? "Mostrando solo productos con stock bajo" : "Click para ver solo stock bajo"}
          </p>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            type="text"
            placeholder="Buscar productos..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-600 bg-slate-800 pl-9 pr-4 py-2 text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <IconFilter className="h-4 w-4 text-slate-500" />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
          >
            <option value="">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-500 text-sm">Ordenar:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "name" | "price" | "stock")}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-white text-sm focus:border-emerald-500 focus:outline-none"
          >
            <option value="name">Nombre</option>
            <option value="price">Precio</option>
            <option value="stock">Stock</option>
          </select>
          <button
            type="button"
            onClick={() => setSortAsc(!sortAsc)}
            className="rounded-lg border border-slate-600 bg-slate-800 p-2 text-slate-400 hover:text-white"
          >
            {sortAsc ? <IconArrowUp className="h-4 w-4" /> : <IconArrowDown className="h-4 w-4" />}
          </button>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700"
        >
          <IconDownload className="h-4 w-4" />
          Exportar
        </button>
        <button
          type="button"
          className="flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-slate-500 cursor-not-allowed"
          title="Próximamente"
        >
          <IconUpload className="h-4 w-4" />
          Importar
        </button>
      </div>

      {loading ? (
        <div className="text-slate-400 py-8">Cargando…</div>
      ) : view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((p) => {
            const isLowStock = p.stock <= (p.minStock ?? STOCK_BAJO_UMBRAL);
            return (
            <div
              key={p._id}
              className={`rounded-xl border p-4 flex flex-col gap-2 ${
                isLowStock
                  ? "border-red-500/80 bg-red-500/10 shadow-[0_0_0_1px_rgba(248,113,113,0.5)]"
                  : "border-slate-600 bg-slate-800/80"
              }`}
            >
              <p className="font-semibold text-white">{p.name}</p>
              <p className="text-xs text-slate-500">{p.barcode || "Sin código"}</p>
              {p.bulkByWeight && (
                <span className="inline-flex rounded bg-amber-600/80 text-white text-xs font-medium px-2 py-0.5">
                  A granel
                </span>
              )}
              <p className="text-emerald-400 font-medium">${p.price.toFixed(2)}{p.bulkByWeight ? "/kg" : ""}</p>
              <p className="text-sm text-slate-400">
                Stock:{" "}
                <span
                  className={
                    p.stock <= (p.minStock ?? STOCK_BAJO_UMBRAL) ? "text-red-400" : "text-white"
                  }
                >
                  {p.bulkByWeight
                    ? `${Number(p.stock).toLocaleString("es-MX", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 3,
                      })} kg`
                    : p.stock}
                </span>
              </p>
              <div className="mt-auto flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="rounded bg-slate-600 px-2 py-1 text-xs hover:bg-slate-500"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(p._id)}
                  className="rounded bg-red-500/20 px-2 py-1 text-xs text-red-300 hover:bg-red-500/30"
                >
                  Eliminar
                </button>
              </div>
            </div>
          )})}
          {filtered.length === 0 && (
            <div className="col-span-full py-12 text-center text-slate-500">
              No hay productos. Crea uno para empezar.
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-600 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-800 text-left text-xs font-semibold uppercase tracking-wider text-slate-300">
              <tr>
                <th className="p-3">Producto</th>
                <th className="p-3">Código</th>
                <th className="p-3">Categoría</th>
                <th className="p-3">Proveedor</th>
                <th className="p-3">Precio</th>
                <th className="p-3">Costo</th>
                <th className="p-3">Stock</th>
                <th className="p-3">Estado</th>
                <th className="p-3 w-24">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {filtered.map((p) => {
                const isLowStock = p.stock <= (p.minStock ?? STOCK_BAJO_UMBRAL);
                return (
                <tr
                  key={p._id}
                  className={`hover:bg-slate-800/50 ${
                    isLowStock ? "border-l-2 border-r-2 border-red-500/80 bg-red-500/5" : ""
                  }`}
                >
                  <td className="p-3">
                    <p className="font-semibold text-white">{p.name}</p>
                    {p.barcode && (
                      <p className="text-xs text-slate-500">Código: {p.barcode}</p>
                    )}
                    {p.bulkByWeight && (
                      <span className="inline-flex rounded bg-amber-600/80 text-white text-xs font-medium px-2 py-0.5 mt-1">
                        A granel
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-white">{p.barcode || "—"}</td>
                  <td className="p-3">
                    {p.category ? (
                      <span className="inline-flex rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-300">
                        {p.category}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="p-3 text-slate-400">{p.supplierId ? (suppliers.find((s) => s._id === p.supplierId)?.name ?? "—") : "—"}</td>
                  <td className="p-3">
                    <p className="font-semibold text-white">
                      ${p.price.toFixed(2)}{p.bulkByWeight ? "/kg" : ""}
                    </p>
                    {gananciaPercent(p) != null && (
                      <p className="text-xs text-emerald-400">{gananciaPercent(p)}% ganancia</p>
                    )}
                  </td>
                  <td className="p-3 text-white">
                    {p.cost != null ? `$${p.cost.toFixed(2)}${p.bulkByWeight ? "/kg" : ""}` : "—"}
                  </td>
                  <td className="p-3">
                    <p>
                      <span
                        className={
                          p.stock <= (p.minStock ?? STOCK_BAJO_UMBRAL)
                            ? "text-red-400"
                            : "text-emerald-400"
                        }
                      >
                        {p.bulkByWeight
                          ? `${Number(p.stock).toLocaleString("es-MX", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 3,
                            })} kg`
                          : p.stock}
                      </span>
                      {!p.bulkByWeight && (
                        <span className="text-slate-500"> / {p.minStock ?? STOCK_BAJO_UMBRAL}</span>
                      )}
                      {p.bulkByWeight && (p.minStock != null && p.minStock > 0) && (
                        <span className="text-slate-500"> / {Number(p.minStock).toFixed(2)} kg mín.</span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">
                      {p.stock <= (p.minStock ?? STOCK_BAJO_UMBRAL) ? "Stock bajo" : "Stock normal"}
                    </p>
                  </td>
                  <td className="p-3">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${p.active !== false ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-500/20 text-slate-400"}`}>
                      {p.active !== false ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="rounded bg-slate-600 px-2 py-1 text-xs hover:bg-slate-500"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p._id)}
                        className="rounded bg-red-500/20 px-2 py-1 text-xs text-red-300 hover:bg-red-500/30"
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              )})}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="p-12 text-center text-slate-500">No hay productos. Crea uno para empezar.</div>
          )}
        </div>
      )}

      {modal !== "cerrado" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-slate-600 bg-slate-800 my-8 shadow-xl">
            <div className="shrink-0 p-6 pb-0">
              <h2 className="text-xl font-bold text-white">
                {modal === "nuevo" ? "Agregar producto" : "Editar producto"}
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto p-6 pt-4 space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Nombre *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Ej. Café Americano"
                  className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2.5 text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Código</label>
                <input
                  type="text"
                  value={form.barcode}
                  onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                    }
                  }}
                  placeholder="Código de barras (opcional)"
                  className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2.5 text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Categoría</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="">Seleccionar...</option>
                  {categoryOptions.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    value={newCategoryInput}
                    onChange={(e) => setNewCategoryInput(e.target.value)}
                    placeholder="Nueva categoría..."
                    className="flex-1 rounded-lg border border-slate-600 bg-slate-700 px-3 py-2 text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addNewCategory}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 shrink-0"
                  >
                    Crear
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Proveedor</label>
                <select
                  value={form.supplierId}
                  onChange={(e) => setForm((f) => ({ ...f, supplierId: e.target.value }))}
                  className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="">Sin asignar</option>
                  {suppliers.map((s) => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
                <p className="text-xs text-slate-500 mt-1">
                  Quien surte este producto. Gestiona proveedores en el menú Proveedores.
                </p>
              </div>
              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.bulkByWeight}
                    onChange={(e) => setForm((f) => ({ ...f, bulkByWeight: e.target.checked }))}
                    className="rounded border-slate-600 bg-slate-700 text-emerald-500 focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-slate-300">Venta a granel (por peso)</span>
                </label>
                <p className="text-xs text-slate-500 mt-1 ml-6">
                  Para productos que se venden por kg (pollo, carnes, frutas, etc.)
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Precio compra *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.cost}
                    onChange={(e) => setForm((f) => ({ ...f, cost: e.target.value }))}
                    className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Precio venta *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                    className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={form.stock}
                    onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                    className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Stock mínimo</label>
                  <input
                    type="number"
                    min="0"
                    value={form.minStock}
                    onChange={(e) => setForm((f) => ({ ...f, minStock: e.target.value }))}
                    className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Estado</label>
                <select
                  value={form.active ? "activo" : "inactivo"}
                  onChange={(e) => setForm((f) => ({ ...f, active: e.target.value === "activo" }))}
                  className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2.5 text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="activo">Activo</option>
                  <option value="inactivo">Inactivo</option>
                </select>
              </div>
              </div>
              <div className="shrink-0 flex gap-3 p-6 pt-4 border-t border-slate-600 bg-slate-800 rounded-b-2xl">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-slate-600 px-5 py-2.5 text-white hover:bg-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-500 px-5 py-2.5 font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  {saving ? "Guardando…" : modal === "nuevo" ? "Agregar" : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
