"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { getProducts, createVenta, type Product, type VentaItem } from "@/lib/api";
import { IconCart, IconSearch } from "@/components/icons";

interface CartItem extends VentaItem {
  subtotal: number;
  byWeight?: boolean;
}

function formatPesoKg(kg: number): string {
  return Number(kg).toFixed(3);
}

export default function VentasPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cobrarLoading, setCobrarLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [barcodeInput, setBarcodeInput] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [modalBulkProduct, setModalBulkProduct] = useState<Product | null>(null);
  const [pesoKg, setPesoKg] = useState("");
  const [montoPagado, setMontoPagado] = useState("");
  const [scaleConnecting, setScaleConnecting] = useState(false);
  const scalePortRef = useRef<any | null>(null);
  const scaleReaderRef = useRef<ReadableStreamDefaultReader<string> | null>(null);

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    setMessage(null);
    try {
      const data = await getProducts();
      setProducts(data);
    } catch (e) {
      setMessage({
        type: "error",
        text: e instanceof Error ? e.message : "No se pudieron cargar los productos.",
      });
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const disconnectScale = useCallback(async () => {
    try {
      if (scaleReaderRef.current) {
        try {
          await scaleReaderRef.current.cancel();
        } catch {
          // ignore
        }
        scaleReaderRef.current.releaseLock();
        scaleReaderRef.current = null;
      }
      if (scalePortRef.current) {
        try {
          await scalePortRef.current.close();
        } catch {
          // ignore
        }
        scalePortRef.current = null;
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    return () => {
      void disconnectScale();
    };
  }, [disconnectScale]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.category && set.add(p.category));
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        !searchInput ||
        p.name.toLowerCase().includes(searchInput.toLowerCase()) ||
        (p.barcode && p.barcode.toLowerCase().includes(searchInput.toLowerCase()));
      const matchCat = !categoryFilter || p.category === categoryFilter;
      return matchSearch && matchCat;
    });
  }, [products, searchInput, categoryFilter]);

  const showMessage = (type: "ok" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const addToCart = useCallback(
    (product: Product) => {
      if (product.stock < 1) {
        showMessage("error", "Sin stock");
        return;
      }
      if (product.bulkByWeight) {
        setModalBulkProduct(product);
        setPesoKg("");
        return;
      }
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === product._id && !i.byWeight);
        if (existing) {
          if (existing.quantity >= product.stock) {
            showMessage("error", "No hay más stock");
            return prev;
          }
          return prev.map((i) =>
            i.productId === product._id && !i.byWeight
              ? { ...i, quantity: i.quantity + 1, subtotal: (i.quantity + 1) * i.price }
              : i
          );
        }
        return [
          ...prev,
          {
            productId: product._id,
            name: product.name,
            price: product.price,
            quantity: 1,
            subtotal: product.price,
          },
        ];
      });
    },
    [products]
  );

  const confirmAddBulk = () => {
    if (!modalBulkProduct) return;
    const kg = parseFloat(pesoKg.replace(",", "."));
    if (Number.isNaN(kg) || kg <= 0) {
      showMessage("error", "Ingresa un peso válido en kg.");
      return;
    }
    const totalKgEnVenta = cart
      .filter((i) => i.productId === modalBulkProduct._id && i.byWeight)
      .reduce((sum, i) => sum + i.quantity, 0);
    if (totalKgEnVenta + kg > modalBulkProduct.stock) {
      showMessage("error", `Stock disponible: ${modalBulkProduct.stock} kg. En la venta ya hay ${totalKgEnVenta.toFixed(3)} kg de este producto.`);
      return;
    }
    setCart((prev) => [
      ...prev,
      {
        productId: modalBulkProduct._id,
        name: modalBulkProduct.name,
        price: modalBulkProduct.price,
        quantity: kg,
        subtotal: kg * modalBulkProduct.price,
        byWeight: true,
      },
    ]);
    showMessage("ok", "Producto agregado a la venta.");
    setModalBulkProduct(null);
    setPesoKg("");
  };

  const handleBuscarCodigo = () => {
    const code = barcodeInput.trim();
    if (!code) return;
    const product = products.find(
      (p) => p.barcode && p.barcode.toLowerCase() === code.toLowerCase()
    );
    if (product) {
      addToCart(product);
      setBarcodeInput("");
    } else {
      showMessage("error", "No se encontró producto con ese código");
    }
  };

  const handleKeyDownBulkModal = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") confirmAddBulk();
  };

  const connectScale = async () => {
    const navSerial = (typeof navigator !== "undefined" && (navigator as any).serial) || null;
    if (!navSerial) {
      showMessage(
        "error",
        "Tu navegador no permite conectar con la báscula. Usa Chrome en escritorio (HTTPS o localhost)."
      );
      return;
    }
    try {
      setScaleConnecting(true);
      await disconnectScale();
      const port = await navSerial.requestPort();
      await port.open({ baudRate: 9600 });
      const textDecoder = new TextDecoderStream();
      void port.readable.pipeTo(textDecoder.writable).catch(() => {});
      const reader: ReadableStreamDefaultReader<string> = textDecoder.readable.getReader();
      scalePortRef.current = port;
      scaleReaderRef.current = reader;

      (async () => {
        let buffer = "";
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            if (!value) continue;
            buffer += value;
            const parts = buffer.split(/\r?\n/);
            buffer = parts.pop() ?? "";
            for (const raw of parts) {
              const cleaned = raw.replace(/[^\d,.\-]/g, "").replace(",", ".");
              const num = parseFloat(cleaned);
              if (!Number.isNaN(num) && num > 0) {
                setPesoKg(num.toFixed(3));
              }
            }
          }
        } catch {
          // ignore read errors
        }
      })().catch(() => {});

      showMessage("ok", "Báscula conectada. Coloca el producto para leer el peso.");
    } catch (e) {
      showMessage("error", e instanceof Error ? e.message : "No se pudo conectar con la báscula.");
      await disconnectScale();
    } finally {
      setScaleConnecting(false);
    }
  };

  const removeFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const updateQuantity = (index: number, delta: number) => {
    const item = cart[index];
    if (!item) return;
    const newQty = Math.max(0, item.quantity + delta);
    if (newQty === 0) {
      setCart((prev) => prev.filter((_, i) => i !== index));
      return;
    }
    const product = products.find((p) => p._id === item.productId);
    const maxQty = product ? product.stock : newQty;
    const qty = Math.min(newQty, maxQty);
    setCart((prev) =>
      prev.map((i, i_) =>
        i_ === index ? { ...i, quantity: qty, subtotal: qty * i.price } : i
      )
    );
  };

  const updateQuantityDirect = (index: number, value: string) => {
    const item = cart[index];
    if (!item) return;
    if (value === "") return;
    const isWeight = item.byWeight;
    const parsed = isWeight ? parseFloat(value.replace(",", ".")) : parseInt(value, 10);
    if (Number.isNaN(parsed)) return;
    const minQty = isWeight ? 0.001 : 1;
    if (parsed < minQty) {
      if (parsed <= 0) setCart((prev) => prev.filter((_, i) => i !== index));
      return;
    }
    const product = products.find((p) => p._id === item.productId);
    const maxQty = product ? product.stock : parsed;
    const qty = Math.min(Math.max(minQty, parsed), maxQty);
    setCart((prev) =>
      prev.map((i, i_) =>
        i_ === index ? { ...i, quantity: qty, subtotal: qty * i.price } : i
      )
    );
  };

  const updateItemPrice = (index: number, value: string) => {
    const item = cart[index];
    if (!item) return;
    const parsed = parseFloat(value.replace(",", "."));
    if (value === "" || Number.isNaN(parsed)) return;
    const price = Math.max(0, parsed);
    setCart((prev) =>
      prev.map((i, i_) =>
        i_ === index ? { ...i, price, subtotal: i.quantity * price } : i
      )
    );
  };

  const handleCobrar = async () => {
    if (cart.length === 0) return;
    setCobrarLoading(true);
    try {
      const payload = cart.map((item) => {
        const product = products.find((p) => p._id === item.productId);
        return {
          productId: item.productId,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          cost: product?.cost,
        };
      });
      const venta = await createVenta(payload);
      setCart([]);
      setMontoPagado("");
      showMessage("ok", `Venta registrada. Total: $${venta.total.toFixed(2)}`);
      loadProducts();
    } catch (e) {
      showMessage("error", e instanceof Error ? e.message : "Error al cobrar");
    } finally {
      setCobrarLoading(false);
    }
  };

  const total = cart.reduce((sum, i) => sum + i.subtotal, 0);

  return (
    <div className="min-h-full flex flex-col">
      <header className="border-b border-slate-700 bg-slate-800/80 px-8 py-5">
        <h1 className="text-2xl font-bold text-white">Nueva Venta</h1>
        <p className="text-slate-400 text-sm mt-0.5">Sistema de punto de venta</p>
      </header>

      {message && (
        <div
          className={`mx-8 mt-4 rounded-xl px-4 py-3 text-sm font-medium flex items-center justify-between gap-4 ${
            message.type === "ok"
              ? "bg-emerald-500/20 text-emerald-300"
              : "bg-red-500/20 text-red-300"
          }`}
        >
          <span>{message.text}</span>
          {message.type === "error" && (
            <button
              type="button"
              onClick={loadProducts}
              className="rounded bg-white/20 px-2 py-1 text-xs hover:bg-white/30"
            >
              Reintentar
            </button>
          )}
        </div>
      )}

      <div className="flex-1 flex gap-6 p-8 min-h-0">
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex flex-wrap gap-3 mb-4">
            <div className="flex flex-1 min-w-[200px] gap-2">
              <input
                type="text"
                placeholder="Escanea o ingresa el código"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleBuscarCodigo()}
                className="flex-1 rounded-lg border-2 border-emerald-500/50 bg-slate-800 px-4 py-2.5 text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleBuscarCodigo}
                className="rounded-lg bg-emerald-500 px-5 py-2.5 font-medium text-white hover:bg-emerald-600 shrink-0"
              >
                Buscar
              </button>
            </div>
          </div>

          <div className="mb-4">
            <div className="relative">
              <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder="Buscar por nombre o código..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full rounded-lg border border-slate-600 bg-slate-800 pl-10 pr-4 py-2.5 text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="mb-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Categorías
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setCategoryFilter("")}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  categoryFilter === ""
                    ? "bg-emerald-500 text-white"
                    : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                }`}
              >
                Todas
              </button>
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategoryFilter(c)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                    categoryFilter === c
                      ? "bg-emerald-500 text-white"
                      : "bg-slate-700 text-slate-300 hover:bg-slate-600"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Productos disponibles
            </p>
            {productsLoading ? (
              <div className="text-slate-400 py-8">Cargando productos…</div>
            ) : (
              <div className="overflow-y-auto max-h-[calc(100vh-420px)] space-y-2 pr-2">
                {filteredProducts.length === 0 ? (
                  <p className="py-8 text-slate-500 text-center">
                    No hay productos que coincidan
                  </p>
                ) : (
                  filteredProducts.map((p) => {
                    const isLowStock = p.stock <= (p.minStock ?? 10);
                    const stockLabel = p.bulkByWeight
                      ? `${Number(p.stock).toLocaleString("es-MX", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 3,
                        })} kg`
                      : p.stock;
                    return (
                    <button
                      key={p._id}
                      type="button"
                      onClick={() => addToCart(p)}
                      disabled={p.stock < 1}
                      className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 text-left transition disabled:opacity-50 disabled:cursor-not-allowed ${
                        isLowStock
                          ? "border-red-500/80 bg-red-500/10 hover:bg-red-500/20"
                          : "border-slate-600 bg-slate-800/80 hover:border-emerald-500/50 hover:bg-slate-800"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-white truncate">
                          {p.category ? `${p.category} ${p.name}` : p.name}
                        </p>
                        <p className="text-sm text-slate-400">
                          ${p.price.toFixed(2)}{p.bulkByWeight ? "/kg" : ""} · Stock:{" "}
                          <span className={isLowStock ? "text-red-400" : "text-slate-200"}>
                            {stockLabel}
                          </span>
                        </p>
                        {p.bulkByWeight && (
                          <span className="inline-flex rounded bg-amber-600/80 text-white text-xs font-medium px-2 py-0.5 mt-1">
                            A granel
                          </span>
                        )}
                      </div>
                      <span className="text-lg font-bold text-emerald-400 shrink-0 ml-2">
                        ${p.price.toFixed(2)}{p.bulkByWeight ? "/kg" : ""}
                      </span>
                    </button>
                  )})
                )}
              </div>
            )}
          </div>
        </div>

        <aside className="w-[380px] shrink-0 flex flex-col rounded-xl border border-slate-600 bg-slate-800/80 overflow-hidden">
          <div className="p-4 border-b border-slate-600">
            <Link
              href="/reportes"
              className="inline-block rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              Devoluciones
            </Link>
          </div>
          <div className="p-4 border-b border-slate-600">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Cliente
            </p>
            <select
              className="w-full rounded-lg border border-slate-600 bg-slate-700 px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
              defaultValue="general"
            >
              <option value="general">Cliente general</option>
            </select>
          </div>
          <div className="flex-1 flex flex-col min-h-0 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Venta actual
            </p>
            {cart.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
                <div className="rounded-full bg-slate-700/80 p-6 mb-4">
                  <IconCart className="h-16 w-16 text-slate-500" />
                </div>
                <p className="font-medium text-white mb-1">No hay productos en la venta</p>
                <p className="text-sm text-slate-500">
                  Escanea códigos o busca productos
                </p>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto space-y-2 min-h-0 mb-4">
                  {cart.map((item, i) => {
                    const product = products.find((p) => p._id === item.productId);
                    const otrosKgMismoProducto = item.byWeight
                      ? cart.filter((c, idx) => idx !== i && c.productId === item.productId && c.byWeight).reduce((s, c) => s + c.quantity, 0)
                      : 0;
                    const maxStock = product
                      ? (item.byWeight ? product.stock - otrosKgMismoProducto : product.stock)
                      : item.quantity;
                    return (
                    <div
                      key={i}
                      className="flex flex-col gap-2 rounded-lg bg-slate-700/60 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-white truncate flex-1 min-w-0">
                          {item.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeFromCart(i)}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-500/20 hover:text-red-300 shrink-0"
                          aria-label="Quitar"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                      {item.byWeight && (
                        <p className="text-xs text-slate-400">
                          Peso: <span className="text-slate-300 font-medium">{formatPesoKg(item.quantity)} kg</span>
                        </p>
                      )}
                      {product && (
                        <p className="text-xs text-slate-500">
                          Stock disponible:{" "}
                          <span className="text-emerald-400 font-medium">
                            {item.byWeight
                              ? `${Number(maxStock).toLocaleString("es-MX", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 3,
                                })} kg`
                              : maxStock}
                          </span>
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <label className="text-slate-400 shrink-0">{item.byWeight ? "Precio/kg" : "Precio unit."}</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.price}
                          onChange={(e) => updateItemPrice(i, e.target.value)}
                          className="w-20 rounded bg-slate-600 border border-slate-500 px-2 py-1 text-white text-right focus:border-emerald-500 focus:outline-none"
                        />
                        {item.byWeight && <span className="text-slate-500">/kg</span>}
                        <span className="text-slate-500">×</span>
                        <label className="text-slate-400 shrink-0">{item.byWeight ? "Peso (kg)" : "Cant."}</label>
                        <input
                          type="number"
                          step={item.byWeight ? "0.001" : "1"}
                          min={item.byWeight ? 0.001 : 1}
                          max={maxStock}
                          value={item.quantity}
                          onChange={(e) => updateQuantityDirect(i, e.target.value)}
                          className="w-20 rounded bg-slate-600 border border-slate-500 px-2 py-1 text-white text-right focus:border-emerald-500 focus:outline-none"
                        />
                        {item.byWeight && <span className="text-slate-500">kg</span>}
                        {!item.byWeight && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateQuantity(i, -1)}
                              className="h-7 w-7 rounded bg-slate-600 text-white hover:bg-slate-500 text-sm font-bold shrink-0"
                            >
                              −
                            </button>
                            <button
                              type="button"
                              onClick={() => updateQuantity(i, 1)}
                              className="h-7 w-7 rounded bg-slate-600 text-white hover:bg-slate-500 text-sm font-bold shrink-0"
                            >
                              +
                            </button>
                          </>
                        )}
                        <span className="text-slate-400 ml-auto">= ${item.subtotal.toFixed(2)}</span>
                      </div>
                    </div>
                    );
                  })}
                </div>
                <div className="border-t border-slate-600 pt-4 space-y-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Items:</span>
                    <span className="text-white font-medium">{cart.length}</span>
                  </div>
                  <div className="flex justify-between text-lg border-b border-slate-600 pb-3">
                    <span className="text-slate-300 font-semibold">Total:</span>
                    <span className="font-bold text-emerald-400">
                      ${total.toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <label className="text-sm text-slate-400">Monto pagado</label>
                      <button
                        type="button"
                        onClick={() => setMontoPagado(total.toFixed(2))}
                        className="rounded-lg bg-emerald-500/80 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                      >
                        Pagado completo
                      </button>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={montoPagado}
                      onChange={(e) => setMontoPagado(e.target.value)}
                      placeholder="0.00"
                      className="w-full rounded-lg border border-slate-600 bg-slate-700 px-4 py-2.5 text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                    {montoPagado && !Number.isNaN(parseFloat(montoPagado)) && parseFloat(montoPagado) > total && (
                      <div className="mt-3 rounded-lg border border-emerald-500/60 bg-slate-900/80 px-4 py-2.5 flex items-center justify-between">
                        <span className="text-sm text-slate-300">Cambio:</span>
                        <span className="text-lg font-semibold text-emerald-400">
                          ${(parseFloat(montoPagado) - total).toFixed(2)}
                        </span>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleCobrar}
                    disabled={cobrarLoading}
                    className="w-full rounded-xl bg-emerald-500 py-3 font-semibold text-white hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {cobrarLoading ? "Procesando…" : "Cobrar e Imprimir"}
                  </button>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>

      {modalBulkProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => { setModalBulkProduct(null); setPesoKg(""); }}
        >
          <div
            className="bg-slate-800 rounded-2xl border border-slate-600 shadow-xl w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-white mb-4">Venta por peso</h3>
            <p className="text-white font-medium mb-1">{modalBulkProduct.name}</p>
            <p className="text-sm text-slate-400 mb-4">
              Precio: ${modalBulkProduct.price.toFixed(2)}/kg · Stock: {Number(modalBulkProduct.stock).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 3 })} kg
            </p>
            <div className="flex items-center justify-between mb-1 gap-3">
              <label className="block text-sm text-slate-300">Peso (kg)</label>
              <button
                type="button"
                onClick={connectScale}
                disabled={scaleConnecting}
                className="rounded-lg bg-emerald-500/80 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {scaleConnecting ? "Conectando báscula..." : "Conectar báscula"}
              </button>
            </div>
            <input
              type="number"
              step="0.001"
              min="0.001"
              max={modalBulkProduct.stock}
              value={pesoKg}
              onChange={(e) => setPesoKg(e.target.value)}
              onKeyDown={handleKeyDownBulkModal}
              placeholder="0"
              className="w-full rounded-lg border border-slate-600 bg-slate-700 px-4 py-2.5 text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none mb-6"
              autoFocus
            />
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => { setModalBulkProduct(null); setPesoKg(""); }}
                className="rounded-lg border border-slate-600 px-4 py-2.5 text-white hover:bg-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmAddBulk}
                className="rounded-lg bg-emerald-500 px-4 py-2.5 font-medium text-white hover:bg-emerald-600"
              >
                Agregar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
