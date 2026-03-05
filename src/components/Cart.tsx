"use client";

import type { VentaItem } from "@/lib/api";

interface CartItem extends VentaItem {
  subtotal: number;
}

interface CartProps {
  items: CartItem[];
  onRemove: (index: number) => void;
  onQuantity: (index: number, delta: number) => void;
  onCobrar: () => void;
  loading?: boolean;
}

export default function Cart({
  items,
  onRemove,
  onQuantity,
  onCobrar,
  loading,
}: CartProps) {
  const total = items.reduce((sum, i) => sum + i.subtotal, 0);

  return (
    <div className="flex h-full flex-col rounded-2xl border border-white/20 bg-slate-900/80 shadow-xl">
      <div className="border-b border-white/20 px-4 py-3">
        <h2 className="text-lg font-bold text-white">Carrito</h2>
        <p className="text-sm text-white/60">{items.length} artículo(s)</p>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
        {items.length === 0 ? (
          <p className="py-8 text-center text-white/50 text-sm">Carrito vacío</p>
        ) : (
          items.map((item, i) => (
            <div
              key={i}
              className="flex items-center gap-2 rounded-lg bg-white/10 p-2"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">
                  {item.name}
                </p>
                <p className="text-xs text-white/60">
                  ${item.price.toFixed(2)} × {item.quantity} = $
                  {item.subtotal.toFixed(2)}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onQuantity(i, -1)}
                  className="h-8 w-8 rounded-lg bg-white/20 text-white hover:bg-white/30 text-sm font-bold"
                >
                  −
                </button>
                <span className="w-6 text-center text-white text-sm">
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => onQuantity(i, 1)}
                  className="h-8 w-8 rounded-lg bg-white/20 text-white hover:bg-white/30 text-sm font-bold"
                >
                  +
                </button>
              </div>
              <button
                type="button"
                onClick={() => onRemove(i)}
                className="rounded-lg p-1.5 text-white/70 hover:bg-red-500/30 hover:text-red-300"
                aria-label="Quitar"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          ))
        )}
      </div>

      <div className="border-t border-white/20 p-4 space-y-3">
        <div className="flex justify-between text-lg">
          <span className="text-white/80">Total</span>
          <span className="font-bold text-emerald-400">
            ${total.toFixed(2)}
          </span>
        </div>
        <button
          type="button"
          onClick={onCobrar}
          disabled={items.length === 0 || loading}
          className="w-full rounded-xl bg-emerald-500 py-3 font-semibold text-white shadow-lg transition hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? "Procesando…" : "Cobrar"}
        </button>
      </div>
    </div>
  );
}
