"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, EyeOff, FileSpreadsheet, Upload } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { inventoryApi, ApiError } from "@/services/inventory-api";
import type { InventorySummaryDTO } from "@/types/inventory";

interface NewInventoryModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (inventory: InventorySummaryDTO, message?: string) => void;
}

type CreationMode = "blank" | "erp_csv";

const ERP_TEMPLATE_CSV = [
  "ean;quantidade;nome;custo;venda",
  "7894900530001;48;Agua Mineral 500ml;1,15;3,00",
  "7896005800027;12;Cafe Torrado 500g;14,50;22,90",
  "INT-0001;10;Embalagem Kraft;18,50;32,00",
].join("\r\n");

function getSuggestedName() {
  const now = new Date();
  const month = new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(now);
  const capitalized = month.charAt(0).toUpperCase() + month.slice(1);
  return `Inventário ${capitalized}`;
}

export function NewInventoryModal({
  open,
  onClose,
  onCreated,
}: NewInventoryModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<CreationMode>("blank");
  const [name, setName] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [csvContent, setCsvContent] = useState("");
  const [startBlind, setStartBlind] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode("blank");
      setName(getSuggestedName());
      setFileName(null);
      setCsvContent("");
      setStartBlind(true);
      setError(null);
    }
  }, [open]);

  function handleDownloadTemplate() {
    const blob = new Blob(["\uFEFF" + ERP_TEMPLATE_CSV], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "modelo-saldo-erp.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    try {
      setCsvContent(await file.text());
    } catch {
      setError("Não foi possível ler o arquivo selecionado.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Informe um nome para a sessão de inventário.");
      return;
    }

    if (mode === "erp_csv" && !csvContent.trim()) {
      setError("Selecione o arquivo CSV com o saldo do ERP.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (mode === "blank") {
        const created = await inventoryApi.createInventory(name.trim());
        onCreated(created);
        onClose();
        return;
      }

      const result = await inventoryApi.importErpInventory({
        name: name.trim(),
        csv: csvContent,
      });

      if (startBlind && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            `simplify-balance:blind:${result.inventory.id}`,
            "1"
          );
        } catch {
          // ignore
        }
      }

      const extras: string[] = [`${result.matchedItems} itens carregados do ERP`];
      if (result.createdProducts > 0) {
        extras.push(`${result.createdProducts} novos no catálogo`);
      }
      if (result.unmatchedCodes.length > 0) {
        extras.push(`${result.unmatchedCodes.length} códigos não encontrados`);
      }

      onCreated(result.inventory, extras.join(" · "));
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Não foi possível criar o inventário."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo Inventário"
      description="Inicie uma contagem livre ou importe o saldo teórico do ERP para auditar divergências."
      maxWidthClass="sm:max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Seletor enxuto de modo */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("blank");
              setError(null);
            }}
            className={`h-8 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              mode === "blank"
                ? "bg-white text-slate-900 shadow-2xs font-semibold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Sessão vazia
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("erp_csv");
              setError(null);
            }}
            className={`h-8 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              mode === "erp_csv"
                ? "bg-white text-slate-900 shadow-2xs font-semibold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Importar saldo ERP
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <Input
          label="Nome da sessão *"
          placeholder="Ex: Balanço Dezembro, Prateleira A..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />

        {mode === "erp_csv" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 truncate">
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                Colunas: ean, quantidade (opcional: nome, custo, venda)
              </span>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                <Download className="h-3 w-3" />
                Modelo
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-xs font-medium text-slate-600 hover:border-blue-400 hover:text-blue-700 transition-colors cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span className="truncate">
                {fileName ? fileName : "Selecionar CSV do saldo do ERP"}
              </span>
            </button>

            <label className="flex items-center gap-2.5 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={startBlind}
                onChange={(e) => setStartBlind(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <EyeOff className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>
                Iniciar em <strong>Contagem Cega</strong> (revelar divergências
                só ao finalizar)
              </span>
            </label>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            {mode === "erp_csv" ? "Importar e iniciar" : "Iniciar contagem"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
