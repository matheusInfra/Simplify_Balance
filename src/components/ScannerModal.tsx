"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  CameraOff,
  Hash,
  ScanBarcode,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { ScannerMode } from "@/types/inventory";

interface ScannerModalProps {
  open: boolean;
  mode: ScannerMode;
  onModeChange: (mode: ScannerMode) => void;
  lastScanLabel?: string | null;
  flashTrigger?: number;
  onDetected: (code: string) => Promise<void> | void;
  onClose: () => void;
}

const DEMO_CODES = [
  { code: "7894900530001", label: "Água Mineral 500ml" },
  { code: "7896005800027", label: "Café Torrado 500g" },
  { code: "7890000009999", label: "EAN Novo (testar criar na hora)" },
];

/**
 * Scanner Inteligente por Câmera (html5-qrcode).
 * - Alternância rápida entre Modo Contínuo (+1) e Modo Quantidade.
 * - Cooldown de 1.4s por código para evitar leituras duplicadas acidentais.
 * - Flash visual verde no viewport a cada leitura confirmada.
 * - Fallback amigável para desktop sem câmera ou permissão negada.
 */
export function ScannerModal({
  open,
  mode,
  onModeChange,
  lastScanLabel,
  flashTrigger = 0,
  onDetected,
  onClose,
}: ScannerModalProps) {
  const uniqueId = useId().replace(/:/g, "");
  const readerId = `barcode-reader-${uniqueId}`;

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [flashing, setFlashing] = useState(false);

  const onDetectedRef = useRef(onDetected);
  const modeRef = useRef(mode);
  const lastCodeRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const processingRef = useRef(false);

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    if (!flashTrigger) return;
    setFlashing(true);
    const t = setTimeout(() => setFlashing(false), 320);
    return () => clearTimeout(t);
  }, [flashTrigger]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    let scannerInstance: {
      stop: () => Promise<void>;
      clear: () => void;
    } | null = null;

    async function startCamera() {
      setStarting(true);
      setCameraError(null);

      try {
        const mod = await import("html5-qrcode");
        if (cancelled) return;

        const { Html5Qrcode, Html5QrcodeSupportedFormats } = mod;

        const html5QrCode = new Html5Qrcode(readerId, {
          verbose: false,
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.ITF,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
        });

        scannerInstance = html5QrCode;

        await html5QrCode.start(
          { facingMode: "environment" },
          {
            fps: 12,
            qrbox: { width: 260, height: 140 },
            aspectRatio: 1.333,
          },
          async (decodedText) => {
            const clean = decodedText.trim();
            if (!clean || processingRef.current) return;

            const now = Date.now();
            if (
              lastCodeRef.current.code === clean &&
              now - lastCodeRef.current.at < 1400
            ) {
              return;
            }

            lastCodeRef.current = { code: clean, at: now };
            processingRef.current = true;

            try {
              await onDetectedRef.current(clean);
              if (modeRef.current === "quantity") {
                onClose();
              }
            } finally {
              setTimeout(() => {
                processingRef.current = false;
              }, 350);
            }
          },
          () => {
            // Frame without barcode — ignore
          }
        );
      } catch {
        if (!cancelled) {
          setCameraError(
            "Não foi possível acessar a câmera neste dispositivo ou a permissão foi negada."
          );
        }
      } finally {
        if (!cancelled) {
          setStarting(false);
        }
      }
    }

    startCamera();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      cancelled = true;
      document.body.style.overflow = prevOverflow;
      if (scannerInstance) {
        scannerInstance
          .stop()
          .catch(() => {})
          .finally(() => {
            try {
              scannerInstance?.clear();
            } catch {
              // ignore cleanup errors
            }
          });
      }
    };
  }, [open, readerId, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Scanner de código de barras"
    >
      {/* Flash visual verde ao ler código */}
      <div
        className={`pointer-events-none fixed inset-0 z-50 bg-emerald-400/35 transition-opacity duration-300 ${
          flashing ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5">
        <div className="flex items-center gap-2">
          <ScanBarcode className="h-5 w-5 text-emerald-400" />
          <span className="text-sm font-bold">Scanner Inteligente</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar scanner"
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="flex justify-center px-4 py-3">
        <div className="grid w-full max-w-sm grid-cols-2 gap-1 rounded-2xl bg-white/10 p-1">
          <button
            type="button"
            onClick={() => onModeChange("continuous")}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              mode === "continuous"
                ? "bg-emerald-500 text-slate-950 shadow-sm"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Zap className="h-4 w-4" />
            Contínuo (+1)
          </button>
          <button
            type="button"
            onClick={() => onModeChange("quantity")}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              mode === "quantity"
                ? "bg-blue-500 text-white shadow-sm"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Hash className="h-4 w-4" />
            Quantidade
          </button>
        </div>
      </div>

      {/* Camera Viewport */}
      <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4">
        {cameraError ? (
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-white/15 bg-white/5 p-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-amber-300">
              <CameraOff className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">
                Câmera indisponível
              </p>
              <p className="text-xs leading-relaxed text-slate-300">
                {cameraError}
              </p>
            </div>

            <div className="space-y-2 pt-2 text-left">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                Simular bip (para testar no desktop)
              </p>
              {DEMO_CODES.map((demo) => (
                <button
                  key={demo.code}
                  type="button"
                  onClick={async () => {
                    await onDetected(demo.code);
                    if (mode === "quantity") onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/10 px-3 py-2.5 text-left hover:bg-white/15 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {demo.label}
                    </p>
                    <p className="font-mono text-[11px] text-slate-300">
                      {demo.code}
                    </p>
                  </div>
                  <ScanBarcode className="h-4 w-4 shrink-0 text-emerald-400" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/20 bg-black">
            <div id={readerId} className="w-full min-h-[280px]" />
            {starting && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 text-xs text-slate-300">
                Iniciando câmera...
              </div>
            )}
          </div>
        )}

        {lastScanLabel && (
          <div className="mt-4 max-w-sm rounded-full border border-emerald-400/40 bg-emerald-500/20 px-4 py-1.5 text-center text-xs font-semibold text-emerald-200">
            {lastScanLabel}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-white/10 px-4 py-3 pb-safe flex items-center justify-between gap-3">
        <p className="text-xs text-slate-400">
          {mode === "continuous"
            ? "Aponte para o código de barras — soma +1 a cada bip."
            : "Ao ler o código, o painel de quantidade abrirá automaticamente."}
        </p>
        <Button
          variant="secondary"
          size="sm"
          onClick={onClose}
          className="shrink-0"
        >
          Concluir
        </Button>
      </div>
    </div>
  );
}
