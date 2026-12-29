import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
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
          <div className="min-h-dvh md:pl-64">
            <Navbar />
            <main className="mx-auto w-full max-w-5xl px-4 pt-4 pb-24 md:px-8 md:py-8">
              {children}
            </main>
          </div>
        </ToastProvider>
      </body>
    </html>
  );
}
