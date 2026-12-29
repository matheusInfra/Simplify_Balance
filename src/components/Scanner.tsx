"use client";

import React from "react";
import { Camera, ScanBarcode, Sparkles } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

interface ScannerProps {
  open: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
}

const DEMO_EANS = [
  { code: "7894900530001", label: "Água Mineral 500ml" },
  { code: "7896005800027", label: "Café Torrado 500g" },
  { code: "7894900011517", label: "Refrigerante Cola 350ml" },
];

/**
 * Componente Scanner de Câmera (Fase 2).
 * Mantém a interface pronta para plugar a leitura real via câmera
 * (ex: html5-qrcode ou BarcodeDetector API) sem alterar a tela principal.
 */
export function Scanner({ open, onClose, onDetected }: ScannerProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Leitor por Câmera (Fase 2)"
      description="A leitura contínua pela câmera do celular será ativada na próxima fase."
      maxWidthClass="sm:max-w-md"
    >
      <div className="space-y-4">
        <div className="relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-6 py-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Camera className="h-7 w-7" />
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-900">
            Scanner de câmera reservado para a Fase 2
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Enquanto isso, você já pode usar um leitor USB/Bluetooth ou digitar o
            código EAN diretamente no campo principal.
          </p>
        </div>

        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            Simular leitura de EAN (dados de exemplo)
          </p>
          <div className="grid gap-2">
            {DEMO_EANS.map((demo) => (
              <button
                key={demo.code}
                type="button"
                onClick={() => {
                  onDetected(demo.code);
                  onClose();
                }}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">
                    {demo.label}
                  </p>
                  <p className="font-mono text-xs text-slate-500">{demo.code}</p>
                </div>
                <ScanBarcode className="h-4 w-4 shrink-0 text-blue-600" />
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <Button variant="secondary" onClick={onClose}>
            Voltar para digitação
          </Button>
        </div>
      </div>
    </Modal>
  );
}
