"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Lock, LockOpen, Package } from "lucide-react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { InventoryHeader } from "@/components/InventoryHeader";
import { OfflineSyncBar } from "@/components/OfflineSyncBar";
import { CategorySummaryAccordion } from "@/components/CategorySummaryAccordion";
import { OmniboxSearch } from "@/components/OmniboxSearch";
import { InventoryToolbar } from "@/components/InventoryToolbar";
import { CountedItemCard } from "@/components/CountedItemCard";
import { QuantityBottomSheet } from "@/components/QuantityBottomSheet";
import { QuickCreateProductModal } from "@/components/QuickCreateProductModal";
import { CloseInventoryReviewModal } from "@/components/CloseInventoryReviewModal";
import { useInventorySession } from "@/hooks/useInventorySession";

export default function InventorySessionPage() {
  const params = useParams<{ id: string }>();
  const inventoryId = params?.id ?? "";

  const session = useInventorySession(inventoryId);
  const { inventory, isClosed } = session;
  const [showCategories, setShowCategories] = useState(false);

  if (session.loading) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-slate-200/80 bg-white py-20 text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        <span className="text-sm">Abrindo sessão...</span>
      </div>
    );
  }

  if (session.notFound || !inventory) {
    return (
      <div className="rounded-xl border border-slate-200/80 bg-white px-6 py-14 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-900">
          Inventário não encontrado
        </p>
        <Link href="/">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Voltar para Inventários
          </Button>
        </Link>
      </div>
    );
  }

  const anyModalOpen =
    Boolean(session.sheetProduct) ||
    session.quickCreateCode !== null ||
    session.closeModalOpen ||
    session.reopenModalOpen ||
    session.deleteModalOpen;

  return (
    <div className="space-y-4">
      {/* Flash visual verde ao bipar */}
      <div
        className={`pointer-events-none fixed inset-0 z-40 bg-emerald-400/20 transition-opacity duration-300 ${
          session.pageFlash ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Cabeçalho flat — fonte única das métricas */}
      <InventoryHeader
        inventory={inventory}
        isClosed={isClosed}
        duplicateBusy={session.duplicateBusy}
        pdfBusy={session.pdfGenerating}
        showCategories={showCategories}
        onToggleCategories={() => setShowCategories((v) => !v)}
        onDuplicate={session.handleDuplicateInventory}
        onDownloadPdf={session.handleDownloadPdf}
        onOpenCloseReview={() => session.setCloseModalOpen(true)}
        onOpenReopen={() => session.setReopenModalOpen(true)}
        onOpenDelete={() => session.setDeleteModalOpen(true)}
      />

      {/* Quebra por categoria sob demanda */}
      <CategorySummaryAccordion
        open={showCategories}
        items={inventory.items}
        totalCost={inventory.totalCost}
        totalSale={inventory.totalSale}
      />

      {/* Barra de sincronização offline (visível só quando há fila pendente) */}
      <OfflineSyncBar
        outboxCount={session.outboxCount}
        isOnline={session.isOnline}
        syncing={session.syncingOutbox}
        conflictError={session.syncConflictError}
        onSyncNow={() => session.syncOutbox(false)}
        onDiscardConflict={session.handleDiscardOutboxConflict}
      />

      {/* Omnibox protagonista (ou aviso discreto quando fechado) */}
      {isClosed ? (
        <div className="flex items-center gap-2 rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs text-slate-600">
          <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>
            Sessão somente leitura. Use <strong>Relatório PDF</strong>,{" "}
            <strong>CSV</strong>, <strong>Duplicar</strong> ou{" "}
            <strong>Reabrir</strong> acima.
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
          onQuickCreate={(code) => session.setQuickCreateCode(code)}
        />
      )}

      {/* Filtros rápidos e ordenação (flat, sem card extra) */}
      <InventoryToolbar
        items={inventory.items}
        filter={session.filter}
        onFilterChange={session.setFilter}
        categoryFilter={session.categoryFilter}
        onCategoryFilterChange={session.setCategoryFilter}
        sort={session.sort}
        onSortChange={session.setSort}
        pendingSyncCount={session.pendingSyncCount}
        isClosed={isClosed}
        blindCount={session.blindCount}
        onToggleBlindCount={session.toggleBlindCount}
      />

      {/* Lista unificada de itens (divide-y, sem card por item) */}
      {inventory.items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <Package className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            Nenhum item contado ainda
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {isClosed
              ? "Esta sessão foi finalizada sem itens."
              : "Bipe um código de barras ou busque um produto acima."}
          </p>
        </div>
      ) : session.visibleItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-700">
            Nenhum item corresponde aos filtros atuais
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              session.setFilter("all");
              session.setCategoryFilter("");
            }}
          >
            Limpar filtros
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white divide-y divide-slate-100">
          {session.visibleItems.map((item) => (
            <CountedItemCard
              key={item.id}
              item={item}
              readOnly={isClosed}
              blindMode={!isClosed && session.blindCount}
              highlighted={session.highlightedProductId === item.productId}
              onSelect={(selected) => session.setSheetProduct(selected.product)}
            />
          ))}
        </div>
      )}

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
        </>
      )}

      {/* Modal de Conferência Pré-Encerramento e Emissão de PDF pós-fechamento */}
      <CloseInventoryReviewModal
        open={session.closeModalOpen}
        inventory={inventory}
        closingBusy={session.closingBusy}
        pdfBusy={session.pdfGenerating}
        onClose={() => session.setCloseModalOpen(false)}
        onConfirmClose={session.handleCloseInventory}
        onDownloadPdf={session.handleDownloadPdf}
      />

      {/* Modal Reabrir */}
      <Modal
        open={session.reopenModalOpen}
        onClose={() => session.setReopenModalOpen(false)}
        title="Reabrir Inventário?"
        description="O status voltará para Em andamento para permitir ajustes."
        maxWidthClass="sm:max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Deseja reabrir{" "}
            <strong className="text-slate-900">{inventory.name}</strong>?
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
              Reabrir
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Excluir */}
      <Modal
        open={session.deleteModalOpen}
        onClose={() => session.setDeleteModalOpen(false)}
        title="Excluir Inventário?"
        description="Os produtos do Catálogo Base serão mantidos; apenas esta sessão será removida."
        maxWidthClass="sm:max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Deseja excluir{" "}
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
              Excluir
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
