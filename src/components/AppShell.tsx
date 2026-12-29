"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "@/components/Navbar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthRoute = pathname === "/login";

  if (isAuthRoute) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-dvh md:pl-60">
      <Navbar />
      <main className="mx-auto w-full max-w-4xl px-4 pt-5 pb-24 md:px-8 md:py-8">
        {children}
      </main>
    </div>
  );
}
