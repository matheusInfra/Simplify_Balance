"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ClipboardList,
  Loader2,
  Lock,
  PlayCircle,
  Plus,
} from "lucide-react";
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
      {/* Page Header + Primary CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Meus Inventários
          </h1>
          <p className="text-sm text-slate-500">
            Inicie um balanço rápido, duplique contagens mensais ou consulte
            sessões finalizadas.
          </p>
        </div>

        <Button
          size="lg"
          onClick={() => setNewModalOpen(true)}
          className="w-full sm:w-auto shadow-sm"
        >
          <Plus className="h-5 w-5" />
          Novo Inventário
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          <span className="text-sm">Carregando inventários...</span>
        </div>
      ) : inventories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <ClipboardList className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            Nenhum inventário criado ainda
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
            Crie sua primeira sessão de contagem para bipar itens e acompanhar
            os totais em tempo real.
          </p>
          <Button className="mt-5" onClick={() => setNewModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Criar primeiro inventário
          </Button>
        </div>
      ) : (
        <div className="space-y-7">
          {/* Em Andamento */}
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <PlayCircle className="h-4 w-4" />
              Em Andamento ({openInventories.length})
            </h2>

            {openInventories.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white/70 px-4 py-6 text-center text-xs text-slate-500">
                Nenhuma contagem em andamento no momento.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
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
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Lock className="h-4 w-4" />
              Finalizados ({closedInventories.length})
            </h2>

            {closedInventories.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white/70 px-4 py-6 text-center text-xs text-slate-500">
                Nenhum inventário finalizado ainda.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {closedInventories.map((inv) => (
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
        </div>
      )}

      <NewInventoryModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        onCreated={(created) => {
          showToast(`Inventário "${created.name}" iniciado!`, "success");
          router.push(`/inventories/${created.id}`);
        }}
      />
    </div>
  );
}
