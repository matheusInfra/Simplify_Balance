"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ClipboardList, BarChart3, BookOpen, Boxes, LogOut } from "lucide-react";

const navItems = [
  {
    href: "/",
    label: "Inventários",
    fullLabel: "Inventários",
    icon: ClipboardList,
    match: (pathname: string) =>
      pathname === "/" || pathname.startsWith("/inventories"),
  },
  {
    href: "/dashboard",
    label: "Dashboard",
    fullLabel: "Dashboard",
    icon: BarChart3,
    match: (pathname: string) => pathname.startsWith("/dashboard"),
  },
  {
    href: "/catalog",
    label: "Catálogo",
    fullLabel: "Catálogo",
    icon: BookOpen,
    match: (pathname: string) => pathname.startsWith("/catalog"),
  },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [authEnabled, setAuthEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.authEnabled) {
          setAuthEnabled(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  };

  return (
    <>
      {/* Mobile Top Header — compacto e sem ruído */}
      <header className="sticky top-0 z-30 flex h-13 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md md:hidden">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Boxes className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-900">
            Simplify Balance
          </span>
        </Link>

        {authEnabled && (
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sair"
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>
        )}
      </header>

      {/* Desktop Left Sidebar — limpo, sem blocos decorativos */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-60 md:flex-col md:border-r md:border-slate-200/80 md:bg-white">
        <div className="flex h-15 items-center gap-2.5 border-b border-slate-100 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Boxes className="h-4.5 w-4.5" />
          </div>
          <span className="truncate text-sm font-semibold tracking-tight text-slate-900">
            Simplify Balance
          </span>
        </div>

        <nav className="flex-1 space-y-0.5 p-3" aria-label="Navegação principal">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-blue-50/80 text-blue-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-blue-600" : "text-slate-400"
                  }`}
                />
                <span>{item.fullLabel}</span>
              </Link>
            );
          })}
        </nav>

        {authEnabled && (
          <div className="border-t border-slate-100 p-3">
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4 shrink-0 text-slate-400" />
              <span>Sair</span>
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação móvel"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid grid-cols-3 gap-1 px-2 pt-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-xs font-medium transition-colors ${
                  active ? "text-blue-600" : "text-slate-500 active:bg-slate-100"
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-blue-50" : "bg-transparent"
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <span className="text-[11px] font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
