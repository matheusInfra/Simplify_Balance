"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { InventoryCard } from "@/components/InventoryCard";
import { NewInventoryModal } from "@/components/NewInventoryModal";
import { inventoryApi, ApiError } from "@/services/inventory-api";
import type { InventorySummaryDTO } from "@/types/inventory";

export default function HomePage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [inventories, setInventories] = useState<InventorySummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  const loadInventories = useCallback(async () => {
    setLoading(true);
    try {
      const data = await inventoryApi.listInventories();
      setInventories(data);
    } catch {
      showToast("Erro ao carregar sessões de inventário.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadInventories();
  }, [loadInventories]);

  const { openInventories, closedInventories } = useMemo(() => {
    return {
      openInventories: inventories.filter((i) => i.status === "OPEN"),
      closedInventories: inventories.filter((i) => i.status === "CLOSED"),
    };
  }, [inventories]);

  async function handleDuplicate(inv: InventorySummaryDTO) {
    setDuplicatingId(inv.id);
    try {
      const created = await inventoryApi.duplicateInventory(inv.id);
      showToast(
        `Nova contagem criada com ${created.totalItems} produtos zerados!`,
        "success"
      );
      router.push(`/inventories/${created.id}`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Erro ao duplicar inventário.",
        "error"
      );
    } finally {
      setDuplicatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho direto e sem ruído */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Inventários
        </h1>

        <Button size="md" onClick={() => setNewModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Novo Inventário
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200/80 bg-white py-16 text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          <span className="text-sm">Carregando...</span>
        </div>
      ) : inventories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <ClipboardList className="mx-auto h-9 w-9 text-slate-300" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900">
            Nenhum inventário ainda
          </h2>
          <p className="mx-auto mt-1 max-w-xs text-xs text-slate-500">
            Crie sua primeira sessão para começar a bipar e acompanhar os totais.
          </p>
          <Button
            size="sm"
            className="mt-4"
            onClick={() => setNewModalOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Novo Inventário
          </Button>
        </div>
      ) : (
        <div className="space-y-7">
          {/* Em Andamento */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Em andamento
              </h2>
              <span className="text-xs font-medium text-slate-400 tabular-nums">
                {openInventories.length}
              </span>
            </div>

            {openInventories.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-400">
                Nenhuma contagem em andamento.
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white divide-y divide-slate-100">
                {openInventories.map((inv) => (
                  <InventoryCard
                    key={inv.id}
                    inventory={inv}
                    duplicating={duplicatingId === inv.id}
                    onDuplicate={handleDuplicate}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Finalizados */}
          {closedInventories.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Finalizados
                </h2>
                <span className="text-xs font-medium text-slate-400 tabular-nums">
                  {closedInventories.length}
                </span>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white divide-y divide-slate-100">
                {closedInventories.map((inv) => (
                  <InventoryCard
                    key={inv.id}
                    inventory={inv}
                    duplicating={duplicatingId === inv.id}
                    onDuplicate={handleDuplicate}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <NewInventoryModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        onCreated={(created, message) => {
          showToast(
            message ?? `Inventário "${created.name}" iniciado!`,
            "success",
            message ? { duration: 4500 } : undefined
          );
          router.push(`/inventories/${created.id}`);
        }}
      />
    </div>
  );
}
