"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Lock, LockOpen, Package } from "lucide-react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { InventoryHeader } from "@/components/InventoryHeader";
import { CategorySummaryAccordion } from "@/components/CategorySummaryAccordion";
import { OmniboxSearch } from "@/components/OmniboxSearch";
import { InventoryToolbar } from "@/components/InventoryToolbar";
import { CountedItemCard } from "@/components/CountedItemCard";
import { QuantityBottomSheet } from "@/components/QuantityBottomSheet";
import { QuickCreateProductModal } from "@/components/QuickCreateProductModal";
import { ScannerModal } from "@/components/ScannerModal";
import { CloseInventoryReviewModal } from "@/components/CloseInventoryReviewModal";
import { useInventorySession } from "@/hooks/useInventorySession";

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

  const hasActiveFilters =
    session.filter !== "all" || session.categoryFilter !== "";

  return (
    <div className="space-y-4">
      {/* Flash visual verde */}
      <div
        className={`pointer-events-none fixed inset-0 z-40 bg-emerald-400/20 transition-opacity duration-300 ${
          session.pageFlash ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Cabeçalho isolado */}
      <InventoryHeader
        inventory={inventory}
        isClosed={isClosed}
        duplicateBusy={session.duplicateBusy}
        onDuplicate={session.handleDuplicateInventory}
        onOpenCloseReview={() => session.setCloseModalOpen(true)}
        onOpenReopen={() => session.setReopenModalOpen(true)}
        onOpenDelete={() => session.setDeleteModalOpen(true)}
      />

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

      {/* Barra de Filtros Rápidos e Ordenação */}
      <InventoryToolbar
        items={inventory.items}
        filter={session.filter}
        onFilterChange={session.setFilter}
        categoryFilter={session.categoryFilter}
        onCategoryFilterChange={session.setCategoryFilter}
        sort={session.sort}
        onSortChange={session.setSort}
      />

      {/* Lista de Itens Contados */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Itens ({session.visibleItems.length}
            {hasActiveFilters ? ` de ${inventory.items.length}` : ""})
          </h2>
          {!isClosed && session.visibleItems.length > 0 && (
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
        ) : session.visibleItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-800">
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
          <div className="space-y-2">
            {session.visibleItems.map((item) => (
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

          <CloseInventoryReviewModal
            open={session.closeModalOpen}
            inventory={inventory}
            closingBusy={session.closingBusy}
            onClose={() => session.setCloseModalOpen(false)}
            onConfirmClose={session.handleCloseInventory}
          />
        </>
      )}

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
