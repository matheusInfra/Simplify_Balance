"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Loader2,
  Lock,
  Package,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { OmniboxSearch } from "@/components/OmniboxSearch";
import { CountedItemCard } from "@/components/CountedItemCard";
import { QuantityBottomSheet } from "@/components/QuantityBottomSheet";
import { QuickCreateProductModal } from "@/components/QuickCreateProductModal";
import { ScannerModal } from "@/components/ScannerModal";
import { inventoryApi, ApiError } from "@/services/inventory-api";
import { triggerScanFeedback } from "@/lib/feedback";
import type {
  CategoryDTO,
  InventoryDetailDTO,
  InventoryItemDTO,
  ProductDTO,
  ScannerMode,
} from "@/types/inventory";

export default function InventorySessionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { showToast } = useToast();

  const inventoryId = params?.id ?? "";

  const [inventory, setInventory] = useState<InventoryDetailDTO | null>(null);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [scannerMode, setScannerMode] = useState<ScannerMode>("continuous");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [lastScanLabel, setLastScanLabel] = useState<string | null>(null);
  const [flashTrigger, setFlashTrigger] = useState(0);
  const [pageFlash, setPageFlash] = useState(false);
  const [highlightedProductId, setHighlightedProductId] = useState<string | null>(
    null
  );

  // Bottom Sheet state
  const [sheetProduct, setSheetProduct] = useState<ProductDTO | null>(null);
  const [sheetBusy, setSheetBusy] = useState(false);

  // Quick Create Modal state ("Não Achou -> Cria na Hora")
  const [quickCreateCode, setQuickCreateCode] = useState<string | null>(null);

  // Close / Delete Confirmation Modals
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closingBusy, setClosingBusy] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const loadData = useCallback(async () => {
    if (!inventoryId) return;
    setLoading(true);
    setNotFound(false);
    try {
      const [invData, catData] = await Promise.all([
        inventoryApi.getInventory(inventoryId),
        inventoryApi.listCategories(),
      ]);
      setInventory(invData);
      setCategories(catData);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setNotFound(true);
      } else {
        showToast("Erro ao carregar inventário.", "error");
      }
    } finally {
      setLoading(false);
    }
  }, [inventoryId, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const countedByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of inventory?.items ?? []) {
      map.set(item.productId, item.quantity);
    }
    return map;
  }, [inventory]);

  const isClosed = inventory?.status === "CLOSED";

  const flashSuccess = useCallback((productId: string) => {
    setFlashTrigger((n) => n + 1);
    setPageFlash(true);
    setHighlightedProductId(productId);
    setTimeout(() => setPageFlash(false), 300);
    setTimeout(() => {
      setHighlightedProductId((curr) => (curr === productId ? null : curr));
    }, 1500);
  }, []);

  const applyItemUpdate = useCallback((updatedItem: InventoryItemDTO) => {
    setInventory((prev) => {
      if (!prev) return prev;
      const filtered = prev.items.filter(
        (it) => it.productId !== updatedItem.productId
      );
      const nextItems = [updatedItem, ...filtered];
      return {
        ...prev,
        items: nextItems,
        totalItems: nextItems.length,
        totalUnits: nextItems.reduce((sum, it) => sum + it.quantity, 0),
      };
    });
  }, []);

  const handleContinuousAddOne = useCallback(
    async (product: ProductDTO) => {
      if (!inventory || inventory.status === "CLOSED") return;
      try {
        const updated = await inventoryApi.upsertInventoryItem(inventory.id, {
          productId: product.id,
          mode: "add",
          quantity: 1,
        });
        applyItemUpdate(updated);
        triggerScanFeedback("success");
        flashSuccess(product.id);
        setLastScanLabel(`${product.name} → ${updated.quantity} un`);
        showToast(`+1 ${product.name} (total: ${updated.quantity})`, "success");
      } catch (err) {
        showToast(
          err instanceof ApiError ? err.message : "Erro ao somar item.",
          "error"
        );
      }
    },
    [inventory, applyItemUpdate, flashSuccess, showToast]
  );

  // Fluxo central: "Achou -> Conta / Não Achou -> Cria na Hora"
  const handleCodeDetected = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code || !inventory || inventory.status === "CLOSED") return;

      try {
        const exact = await inventoryApi.lookupProductByCode(code);
        if (exact) {
          if (scannerMode === "continuous") {
            await handleContinuousAddOne(exact);
          } else {
            triggerScanFeedback("success");
            setSheetProduct(exact);
          }
          return;
        }

        // Busca textual caso não seja EAN/ID exato
        const matches = await inventoryApi.listProducts({ q: code });
        if (matches.length === 1) {
          if (scannerMode === "continuous") {
            await handleContinuousAddOne(matches[0]);
          } else {
            triggerScanFeedback("success");
            setSheetProduct(matches[0]);
          }
          return;
        }

        // Não achou -> abre mini-formulário na hora com EAN preenchido
        triggerScanFeedback("new");
        setScannerOpen(false);
        setQuickCreateCode(code);
      } catch {
        showToast("Erro ao consultar o catálogo.", "error");
      }
    },
    [inventory, scannerMode, handleContinuousAddOne, showToast]
  );

  async function handleBottomSheetConfirm(payload: {
    productId: string;
    mode: "add" | "set";
    quantity: number;
  }) {
    if (!inventory) return;
    setSheetBusy(true);
    try {
      const updated = await inventoryApi.upsertInventoryItem(
        inventory.id,
        payload
      );
      applyItemUpdate(updated);
      triggerScanFeedback("success");
      flashSuccess(updated.productId);
      setSheetProduct(null);
      showToast(
        `${updated.product.name}: ${updated.quantity} un registradas`,
        "success"
      );
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao salvar quantidade.",
        "error"
      );
    } finally {
      setSheetBusy(false);
    }
  }

  async function handleBottomSheetRemove(productId: string) {
    if (!inventory) return;
    setSheetBusy(true);
    try {
      await inventoryApi.removeInventoryItem(inventory.id, productId);
      setInventory((prev) => {
        if (!prev) return prev;
        const nextItems = prev.items.filter((it) => it.productId !== productId);
        return {
          ...prev,
          items: nextItems,
          totalItems: nextItems.length,
          totalUnits: nextItems.reduce((sum, it) => sum + it.quantity, 0),
        };
      });
      setSheetProduct(null);
      showToast("Item removido desta contagem.", "info");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao remover item.",
        "error"
      );
    } finally {
      setSheetBusy(false);
    }
  }

  async function handleCloseInventory() {
    if (!inventory) return;
    setClosingBusy(true);
    try {
      const closed = await inventoryApi.closeInventory(inventory.id);
      setInventory(closed);
      setCloseModalOpen(false);
      showToast("Inventário finalizado! Exportação CSV liberada.", "success");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao finalizar inventário.",
        "error"
      );
    } finally {
      setClosingBusy(false);
    }
  }

  async function handleDeleteInventory() {
    if (!inventory) return;
    setDeletingBusy(true);
    try {
      await inventoryApi.deleteInventory(inventory.id);
      showToast(`Inventário "${inventory.name}" excluído.`, "info");
      router.push("/");
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao excluir inventário.",
        "error"
      );
    } finally {
      setDeletingBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        <span className="text-sm">Abrindo sessão de inventário...</span>
      </div>
    );
  }

  if (notFound || !inventory) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center space-y-3">
        <p className="text-base font-semibold text-slate-900">
          Inventário não encontrado
        </p>
        <Link href="/">
          <Button variant="secondary">
            <ArrowLeft className="h-4 w-4" />
            Voltar para Meus Inventários
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Flash visual verde na tela principal */}
      <div
        className={`pointer-events-none fixed inset-0 z-40 bg-emerald-400/20 transition-opacity duration-300 ${
          pageFlash ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Compact Sticky-Friendly Header */}
      <header className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 min-w-0">
            <Link
              href="/"
              aria-label="Voltar para inventários"
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-lg font-bold text-slate-900 sm:text-xl">
                  {inventory.name}
                </h1>
                {isClosed ? (
                  <Badge variant="neutral">
                    <Lock className="h-3 w-3" />
                    Finalizado
                  </Badge>
                ) : (
                  <Badge variant="success">Em andamento</Badge>
                )}
              </div>

              <p className="mt-0.5 text-xs font-medium text-slate-500 tabular-nums">
                <strong className="text-slate-800">{inventory.totalItems}</strong>{" "}
                {inventory.totalItems === 1 ? "item" : "itens"} •{" "}
                <strong className="text-blue-700">{inventory.totalUnits}</strong>{" "}
                {inventory.totalUnits === 1 ? "unidade" : "unidades"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isClosed ? (
              <a
                href={inventoryApi.getExportCsvUrl(inventory.id)}
                download
                className="w-full sm:w-auto"
              >
                <Button size="md" className="w-full sm:w-auto">
                  <Download className="h-4 w-4" />
                  Exportar CSV
                </Button>
              </a>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDeleteModalOpen(true)}
                  title="Excluir inventário em andamento"
                  aria-label="Excluir inventário"
                  className="text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="success"
                  size="md"
                  onClick={() => setCloseModalOpen(true)}
                  className="flex-1 sm:flex-none"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Finalizar Inventário
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Read-only lock banner when CLOSED */}
      {isClosed ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-100/80 px-4 py-3 text-xs font-medium text-slate-600">
          <Lock className="h-4 w-4 shrink-0 text-slate-500" />
          <span>
            Este inventário foi finalizado e está travado em{" "}
            <strong className="text-slate-800">modo somente leitura</strong>.
            Use o botão <strong>Exportar CSV</strong> acima para baixar o
            resumo.
          </span>
        </div>
      ) : (
        <OmniboxSearch
          scannerMode={scannerMode}
          onScannerModeChange={setScannerMode}
          countedByProductId={countedByProductId}
          onSelectProduct={(product) => {
            if (scannerMode === "continuous") {
              handleContinuousAddOne(product);
            } else {
              setSheetProduct(product);
            }
          }}
          onSubmitCode={handleCodeDetected}
          onOpenScanner={() => {
            setLastScanLabel(null);
            setScannerOpen(true);
          }}
          onQuickCreate={(code) => setQuickCreateCode(code)}
        />
      )}

      {/* Lista de Itens Contados (Cards Compactos) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Itens contados ({inventory.items.length})
          </h2>
          {!isClosed && inventory.items.length > 0 && (
            <span className="text-[11px] text-slate-400">
              Toque em um item para ajustar
            </span>
          )}
        </div>

        {inventory.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
            <Package className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              Nenhum item contado ainda
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isClosed
                ? "Esta sessão foi finalizada sem itens registrados."
                : "Use a busca ou o botão de Scanner acima para começar a contar."}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {inventory.items.map((item) => (
              <CountedItemCard
                key={item.id}
                item={item}
                readOnly={isClosed}
                highlighted={highlightedProductId === item.productId}
                onSelect={(selected) => setSheetProduct(selected.product)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Bottom Sheet de Quantidade + Proteção contra Sobrescrita */}
      {!isClosed && (
        <>
          <QuantityBottomSheet
            open={Boolean(sheetProduct)}
            product={sheetProduct}
            existingQuantity={
              sheetProduct
                ? (countedByProductId.get(sheetProduct.id) ?? null)
                : null
            }
            busy={sheetBusy}
            onClose={() => setSheetProduct(null)}
            onConfirm={handleBottomSheetConfirm}
            onRemove={handleBottomSheetRemove}
          />

          <QuickCreateProductModal
            open={quickCreateCode !== null}
            inventoryId={inventory.id}
            initialCode={quickCreateCode ?? ""}
            categories={categories}
            onClose={() => setQuickCreateCode(null)}
            onCreated={(createdItem) => {
              applyItemUpdate(createdItem);
              triggerScanFeedback("success");
              flashSuccess(createdItem.productId);
              showToast(
                `"${createdItem.product.name}" criado e contado (${createdItem.quantity} un)!`,
                "success"
              );
            }}
          />

          <ScannerModal
            open={scannerOpen}
            mode={scannerMode}
            onModeChange={setScannerMode}
            lastScanLabel={lastScanLabel}
            flashTrigger={flashTrigger}
            onDetected={handleCodeDetected}
            onClose={() => setScannerOpen(false)}
          />
        </>
      )}

      {/* Modal Finalizar Inventário */}
      <Modal
        open={closeModalOpen}
        onClose={() => setCloseModalOpen(false)}
        title="Finalizar Inventário?"
        description="Após finalizar, esta contagem ficará travada em modo somente leitura e liberará a exportação em CSV."
        maxWidthClass="sm:max-w-sm"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600 border border-slate-200/80 space-y-1">
            <p>
              Sessão: <strong className="text-slate-900">{inventory.name}</strong>
            </p>
            <p className="tabular-nums">
              Resumo: <strong className="text-slate-900">{inventory.totalItems}</strong> itens distintos •{" "}
              <strong className="text-blue-700">{inventory.totalUnits}</strong> unidades
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setCloseModalOpen(false)}
              disabled={closingBusy}
            >
              Cancelar
            </Button>
            <Button
              variant="success"
              onClick={handleCloseInventory}
              loading={closingBusy}
            >
              Confirmar e Finalizar
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Excluir Inventário Aberto */}
      <Modal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Excluir Inventário?"
        description="Os produtos cadastrados no Catálogo Base serão mantidos; apenas esta sessão será removida."
        maxWidthClass="sm:max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Deseja excluir a sessão{" "}
            <strong className="text-slate-900">{inventory.name}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setDeleteModalOpen(false)}
              disabled={deletingBusy}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteInventory}
              loading={deletingBusy}
            >
              Excluir sessão
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
