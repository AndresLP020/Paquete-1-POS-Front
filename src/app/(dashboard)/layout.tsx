"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { IconBag, IconHome, IconCube, IconTruck, IconCart, IconChart, IconUsers } from "@/components/icons";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: IconHome },
  { href: "/productos", label: "Productos", icon: IconCube },
  { href: "/proveedores", label: "Proveedores", icon: IconTruck },
  { href: "/ventas", label: "Ventas", icon: IconCart },
  { href: "/reportes", label: "Reportes", icon: IconChart },
  { href: "/usuarios", label: "Usuarios", icon: IconUsers, adminOnly: true },
];

export default function DashboardLayout({
  children,
}: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900">
        <div className="text-white/70">Cargando…</div>
      </div>
    );
  }

  const showNav = nav.filter((n) => !n.adminOnly || user.role === "admin");

  return (
    <div className="min-h-screen bg-[#0f172a] flex">
      <aside className="w-60 border-r border-slate-700/80 bg-slate-800/80 flex flex-col">
        <div className="p-5 border-b border-slate-700/80">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500 text-white">
              <IconBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold text-white text-lg leading-tight">Punto de Venta</h2>
              <p className="text-xs text-slate-400">Sistema de ventas</p>
            </div>
          </div>
        </div>
        <div className="px-3 py-4">
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Menú principal
          </p>
          <nav className="space-y-0.5">
            {showNav.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-emerald-500 text-white"
                      : "text-slate-300 hover:bg-slate-700/60 hover:text-white"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="mt-auto p-3 border-t border-slate-700/80">
          <p className="px-3 text-xs text-slate-500 mb-1">{user.username}</p>
          <button
            type="button"
            onClick={() => {
              logout();
              router.replace("/login");
            }}
            className="w-full flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-400 hover:bg-red-500/20 hover:text-red-300"
          >
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto bg-slate-900/50">{children}</main>
    </div>
  );
}
