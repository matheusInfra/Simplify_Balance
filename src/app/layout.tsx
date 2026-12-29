import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { ToastProvider } from "@/components/ui/Toast";
import { ConnectionBanner } from "@/components/ui/ConnectionBanner";

export const metadata: Metadata = {
  title: "Simplify Balance",
  description:
    "Sessões de inventário rápidas, scanner de código de barras e dashboard de balanços sem burocracia.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Simplify Balance",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#2563eb",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh bg-slate-50 font-sans text-slate-900 antialiased">
        <ToastProvider>
          <ConnectionBanner />
          <AppShell>{children}</AppShell>
        </ToastProvider>
      </body>
    </html>
  );
}
