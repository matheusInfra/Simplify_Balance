"use client";

import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { inventoryApi, ApiError } from "@/services/inventory-api";
import type { CsvImportSummaryDTO } from "@/types/inventory";

interface ImportCsvModalProps {
  open: boolean;
  onClose: () => void;
  onImported: () => Promise<void>;
}

const SAMPLE_CSV = [
  "nome,ean,categoria,custo,venda",
  "Suco Integral Uva 1L,7891234560001,Bebidas,8.50,14.90",
  "Sabao em Po 1kg,7891234560002,Limpeza,11.20,18.50",
  "Fita Adesiva Transparente,,Escritorio,3.10,6.50",
].join("\r\n");

export function ImportCsvModal({
  open,
  onClose,
  onImported,
}: ImportCsvModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [csvContent, setCsvContent] = useState("");
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<CsvImportSummaryDTO | null>(null);

  function resetAndClose() {
    setFileName(null);
    setCsvContent("");
    setError(null);
    setSummary(null);
    onClose();
  }

  function handleDownloadTemplate() {
    const blob = new Blob(["\uFEFF" + SAMPLE_CSV], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "modelo-catalogo-simplify-balance.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    setSummary(null);
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    try {
      const text = await file.text();
      setCsvContent(text);
    } catch {
      setError("Não foi possível ler o arquivo selecionado.");
    }
  }

  async function handleImport() {
    if (!csvContent.trim()) {
      setError("Selecione um arquivo CSV primeiro.");
      return;
    }

    setImporting(true);
    setError(null);
    try {
      const result = await inventoryApi.importProductsCsv(csvContent);
      setSummary(result);
      await onImported();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Erro ao importar produtos do CSV."
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title="Importar Produtos via CSV"
      description="Colunas aceitas: nome, ean, categoria, custo, venda (separados por vírgula ou ponto e vírgula)."
      maxWidthClass="sm:max-w-lg"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-blue-600" />
            <span className="text-xs text-slate-600 truncate">
              Precisa de um exemplo pronto?
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownloadTemplate}
            className="shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Baixar modelo
          </Button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        {summary ? (
          <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-center gap-2 text-emerald-900">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <p className="text-sm font-bold">Importação concluída!</p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-white px-3 py-2 border border-emerald-100">
                <span className="block text-slate-500">Produtos criados</span>
                <strong className="text-base text-emerald-700 tabular-nums">
                  {summary.created}
                </strong>
              </div>
              <div className="rounded-xl bg-white px-3 py-2 border border-emerald-100">
                <span className="block text-slate-500">EANs atualizados</span>
                <strong className="text-base text-blue-700 tabular-nums">
                  {summary.updated}
                </strong>
              </div>
              <div className="rounded-xl bg-white px-3 py-2 border border-emerald-100">
                <span className="block text-slate-500">Categorias criadas</span>
                <strong className="text-base text-slate-800 tabular-nums">
                  {summary.categoriesCreated}
                </strong>
              </div>
              <div className="rounded-xl bg-white px-3 py-2 border border-emerald-100">
                <span className="block text-slate-500">Linhas ignoradas</span>
                <strong className="text-base text-slate-600 tabular-nums">
                  {summary.skipped}
                </strong>
              </div>
            </div>

            {summary.errors.length > 0 && (
              <ul className="max-h-28 overflow-y-auto rounded-xl bg-white/80 p-2.5 text-[11px] text-rose-700 space-y-1 border border-rose-100">
                {summary.errors.map((msg, i) => (
                  <li key={i}>• {msg}</li>
                ))}
              </ul>
            )}

            <div className="flex justify-end pt-1">
              <Button onClick={resetAndClose}>Concluir</Button>
            </div>
          </div>
        ) : (
          <>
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
              className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-6 py-8 text-center transition-colors hover:border-blue-300 hover:bg-blue-50/30 cursor-pointer"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <Upload className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-800">
                {fileName ? fileName : "Selecionar arquivo .CSV"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Categorias novas são criadas automaticamente e EANs já existentes
                são atualizados.
              </p>
            </button>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                variant="secondary"
                onClick={resetAndClose}
                disabled={importing}
              >
                Cancelar
              </Button>
              <Button
                onClick={handleImport}
                loading={importing}
                disabled={!csvContent.trim()}
              >
                <Upload className="h-4 w-4" />
                Importar agora
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
