"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ScanBarcode, Package, Tags, Boxes } from "lucide-react";

const navItems = [
  {
    href: "/",
    label: "Contagem",
    fullLabel: "Contagem Rápida",
    icon: ScanBarcode,
  },
  {
    href: "/items",
    label: "Itens",
    fullLabel: "Itens & Estoque",
    icon: Package,
  },
  {
    href: "/categories",
    label: "Categorias",
    fullLabel: "Categorias",
    icon: Tags,
  },
];

export function Navbar() {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md md:hidden">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
            <Boxes className="h-4.5 w-4.5" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-slate-900">
              Inventário Simples
            </span>
            <span className="block text-[10px] font-medium text-slate-500">
              Contagem rápida de estoque
            </span>
          </div>
        </Link>
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200/80">
          Pronto
        </span>
      </header>

      {/* Desktop Left Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-slate-200/80 md:bg-white">
        <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
            <Boxes className="h-5 w-5" />
          </div>
          <div className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-bold tracking-tight text-slate-900">
              Inventário Simples
            </span>
            <span className="block text-xs text-slate-500">
              Estoque sem burocracia
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Navegação principal">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    active ? "text-blue-600" : "text-slate-400"
                  }`}
                />
                <span>{item.fullLabel}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/70">
            <p className="text-xs font-semibold text-slate-700">
              Leitor USB / Bluetooth
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Na tela de Contagem, bipar o código EAN preenche e busca o item
              automaticamente.
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação móvel"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid grid-cols-3 gap-1 px-2 pt-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-medium transition-colors ${
                  active ? "text-blue-600" : "text-slate-500 active:bg-slate-100"
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-blue-50" : "bg-transparent"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-semibold">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
