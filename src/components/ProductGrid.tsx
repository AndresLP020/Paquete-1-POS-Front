"use client";

import type { Product } from "@/lib/api";

interface ProductGridProps {
  products: Product[];
  onAdd: (product: Product) => void;
  loading?: boolean;
}

export default function ProductGrid({ products, onAdd, loading }: ProductGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="h-32 rounded-xl bg-white/10 animate-pulse" />
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-white/20 bg-white/5 p-8 text-center text-white/70">
        <p className="text-lg">No hay productos. Agrega productos desde el backend.</p>
        <p className="mt-2 text-sm">GET /api/products</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      {products.map((p) => (
        <button
          key={p._id}
          type="button"
          onClick={() => onAdd(p)}
          className="flex flex-col rounded-xl border border-white/20 bg-white/10 p-4 text-left transition hover:bg-white/20 hover:border-emerald-400/50 focus:outline-none focus:ring-2 focus:ring-emerald-400"
        >
          <span className="font-semibold text-white truncate">{p.name}</span>
          <span className="mt-1 text-lg font-bold text-emerald-300">
            ${p.price.toFixed(2)}
          </span>
          <span className="mt-1 text-xs text-white/60">Stock: {p.stock}</span>
        </button>
      ))}
    </div>
  );
}
