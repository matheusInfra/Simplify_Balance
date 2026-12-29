"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  Lock,
  LockOpen,
  Package,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { OmniboxSearch } from "@/components/OmniboxSearch";
import { CountedItemCard } from "@/components/CountedItemCard";
import { QuantityBottomSheet } from "@/components/QuantityBottomSheet";
import { QuickCreateProductModal } from "@/components/QuickCreateProductModal";
import { ScannerModal } from "@/components/ScannerModal";
import { CategorySummaryAccordion } from "@/components/CategorySummaryAccordion";
import { useInventorySession } from "@/hooks/useInventorySession";
import { inventoryApi } from "@/services/inventory-api";
import { formatBRL } from "@/lib/currency";

export default function InventorySessionPage() {
  const params = useParams<{ id: string }>();
  const inventoryId = params?.id ?? "";

  const session = useInventorySession(inventoryId);
  const { inventory, isClosed } = session;

  if (session.loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        <span className="text-sm">Abrindo sessão de inventário...</span>
      </div>
    );
  }

  if (session.notFound || !inventory) {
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

  const anyModalOpen =
    Boolean(session.sheetProduct) ||
    session.quickCreateCode !== null ||
    session.scannerOpen ||
    session.closeModalOpen ||
    session.reopenModalOpen ||
    session.deleteModalOpen;

  return (
    <div className="space-y-4">
      {/* Flash visual verde */}
      <div
        className={`pointer-events-none fixed inset-0 z-40 bg-emerald-400/20 transition-opacity duration-300 ${
          session.pageFlash ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Header compacto */}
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
                {inventory.totalCost > 0 && (
                  <>
                    {" "}
                    •{" "}
                    <strong className="text-slate-800">
                      {formatBRL(inventory.totalCost)}
                    </strong>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={session.duplicateBusy}
              onClick={session.handleDuplicateInventory}
              title="Criar nova contagem zerada com os mesmos produtos"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicar
            </Button>

            {isClosed ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => session.setReopenModalOpen(true)}
                >
                  <LockOpen className="h-3.5 w-3.5" />
                  Reabrir
                </Button>
                <a
                  href={inventoryApi.getExportCsvUrl(inventory.id)}
                  download
                  className="flex-1 sm:flex-none"
                >
                  <Button size="sm" className="w-full sm:w-auto">
                    <Download className="h-3.5 w-3.5" />
                    Exportar CSV
                  </Button>
                </a>
              </>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => session.setDeleteModalOpen(true)}
                  title="Excluir inventário em andamento"
                  aria-label="Excluir inventário"
                  className="h-9 w-9 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="success"
                  size="sm"
                  onClick={() => session.setCloseModalOpen(true)}
                  className="flex-1 sm:flex-none"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Finalizar
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Painel recolhível de Resumo por Categoria + Valor Acumulado */}
      <CategorySummaryAccordion
        items={inventory.items}
        totalCost={inventory.totalCost}
        totalSale={inventory.totalSale}
      />

      {/* Aviso de Somente Leitura ou Omnibox */}
      {isClosed ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-slate-100/80 px-4 py-3 text-xs font-medium text-slate-600">
          <Lock className="h-4 w-4 shrink-0 text-slate-500" />
          <span>
            Este inventário está travado em{" "}
            <strong className="text-slate-800">modo somente leitura</strong>.
            Você pode <strong>Exportar CSV</strong>, <strong>Duplicar</strong>{" "}
            para uma nova contagem ou <strong>Reabrir</strong> caso precise
            corrigir algo.
          </span>
        </div>
      ) : (
        <OmniboxSearch
          scannerMode={session.scannerMode}
          onScannerModeChange={session.setScannerMode}
          externalScannerMode={session.externalScannerMode}
          onExternalScannerModeChange={session.setExternalScannerMode}
          focusLockPaused={anyModalOpen}
          countedByProductId={session.countedByProductId}
          onSelectProduct={(product) => {
            if (session.scannerMode === "continuous") {
              session.handleContinuousAddOne(product);
            } else {
              session.setSheetProduct(product);
            }
          }}
          onSubmitCode={session.handleCodeDetected}
          onOpenScanner={() => {
            session.setLastScanLabel(null);
            session.setScannerOpen(true);
          }}
          onQuickCreate={(code) => session.setQuickCreateCode(code)}
        />
      )}

      {/* Lista de Itens Contados */}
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
                : "Use a busca, um leitor USB/Bluetooth ou o botão de Scanner acima."}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {inventory.items.map((item) => (
              <CountedItemCard
                key={item.id}
                item={item}
                readOnly={isClosed}
                highlighted={session.highlightedProductId === item.productId}
                onSelect={(selected) => session.setSheetProduct(selected.product)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Modais operacionais de sessão aberta */}
      {!isClosed && (
        <>
          <QuantityBottomSheet
            open={Boolean(session.sheetProduct)}
            product={session.sheetProduct}
            existingQuantity={
              session.sheetProduct
                ? (session.countedByProductId.get(session.sheetProduct.id) ??
                  null)
                : null
            }
            busy={session.sheetBusy}
            onClose={() => session.setSheetProduct(null)}
            onConfirm={session.handleBottomSheetConfirm}
            onRemove={session.handleBottomSheetRemove}
          />

          <QuickCreateProductModal
            open={session.quickCreateCode !== null}
            inventoryId={inventory.id}
            initialCode={session.quickCreateCode ?? ""}
            categories={session.categories}
            onClose={() => session.setQuickCreateCode(null)}
            onCreated={session.handleQuickCreated}
          />

          <ScannerModal
            open={session.scannerOpen}
            mode={session.scannerMode}
            onModeChange={session.setScannerMode}
            lastScanLabel={session.lastScanLabel}
            flashTrigger={session.flashTrigger}
            onDetected={session.handleCodeDetected}
            onClose={() => session.setScannerOpen(false)}
          />
        </>
      )}

      {/* Modal Finalizar */}
      <Modal
        open={session.closeModalOpen}
        onClose={() => session.setCloseModalOpen(false)}
        title="Finalizar Inventário?"
        description="A contagem ficará travada em modo somente leitura e liberará a exportação em CSV e os comparativos no Dashboard."
        maxWidthClass="sm:max-w-sm"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600 border border-slate-200/80 space-y-1">
            <p>
              Sessão: <strong className="text-slate-900">{inventory.name}</strong>
            </p>
            <p className="tabular-nums">
              Resumo:{" "}
              <strong className="text-slate-900">{inventory.totalItems}</strong>{" "}
              SKUs •{" "}
              <strong className="text-blue-700">{inventory.totalUnits}</strong>{" "}
              unidades •{" "}
              <strong className="text-slate-900">
                {formatBRL(inventory.totalCost)}
              </strong>
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => session.setCloseModalOpen(false)}
              disabled={session.closingBusy}
            >
              Cancelar
            </Button>
            <Button
              variant="success"
              onClick={session.handleCloseInventory}
              loading={session.closingBusy}
            >
              Confirmar e Finalizar
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Reabrir Inventário */}
      <Modal
        open={session.reopenModalOpen}
        onClose={() => session.setReopenModalOpen(false)}
        title="Reabrir Inventário?"
        description="O status voltará para Em Andamento e o fechamento atual será limpo para permitir ajustes."
        maxWidthClass="sm:max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Tem certeza que deseja reabrir{" "}
            <strong className="text-slate-900">{inventory.name}</strong> para
            edição?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => session.setReopenModalOpen(false)}
              disabled={session.reopeningBusy}
            >
              Cancelar
            </Button>
            <Button
              onClick={session.handleReopenInventory}
              loading={session.reopeningBusy}
            >
              <LockOpen className="h-4 w-4" />
              Reabrir sessão
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Excluir Inventário */}
      <Modal
        open={session.deleteModalOpen}
        onClose={() => session.setDeleteModalOpen(false)}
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
              onClick={() => session.setDeleteModalOpen(false)}
              disabled={session.deletingBusy}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={session.handleDeleteInventory}
              loading={session.deletingBusy}
            >
              Excluir sessão
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
