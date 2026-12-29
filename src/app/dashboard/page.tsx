"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { DashboardKpis } from "@/components/dashboard/DashboardKpis";
import { CategoryDistribution } from "@/components/dashboard/CategoryDistribution";
import { BalanceComparisonList } from "@/components/dashboard/BalanceComparisonList";
import { inventoryApi } from "@/services/inventory-api";
import type { DashboardDataDTO } from "@/types/inventory";

export default function DashboardPage() {
  const { showToast } = useToast();

  const [data, setData] = useState<DashboardDataDTO | null>(null);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(
    async (inventoryId?: string) => {
      setLoading(true);
      try {
        const res = await inventoryApi.getDashboard(inventoryId || undefined);
        setData(res);
        if (res.selectedInventory && !inventoryId) {
          setSelectedId(res.selectedInventory.id);
        }
      } catch {
        showToast("Erro ao carregar indicadores do Dashboard.", "error");
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function handleSelectInventory(nextId: string) {
    setSelectedId(nextId);
    loadDashboard(nextId);
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho compacto + seletor exclusivo de balanços encerrados */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Dashboard
        </h1>

        {data && data.inventories.length > 0 && (
          <div className="w-full sm:w-72">
            <label htmlFor="dashboard-inv-select" className="sr-only">
              Selecionar balanço finalizado
            </label>
            <select
              id="dashboard-inv-select"
              value={selectedId}
              onChange={(e) => handleSelectInventory(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {data.inventories.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading && !data ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200/80 bg-white py-20 text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          <span className="text-sm">Calculando indicadores...</span>
        </div>
      ) : !data || !data.selectedInventory ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center space-y-3">
          <BarChart3 className="mx-auto h-9 w-9 text-slate-300" />
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900">
              {data && data.openInventoriesCount > 0
                ? "Nenhum balanço finalizado ainda"
                : "Sem dados para exibir ainda"}
            </h2>
            <p className="mx-auto max-w-sm text-xs leading-relaxed text-slate-500">
              {data && data.openInventoriesCount > 0
                ? "O Dashboard consolida apenas balanços encerrados para garantir números fiéis. Conclua sua contagem em andamento para visualizar KPIs e comparativos."
                : "Crie, conte e finalize seu primeiro inventário para visualizar patrimônio e evolução histórica aqui."}
            </p>
          </div>

          <div className="pt-1">
            {data?.latestOpenInventory ? (
              <Link href={`/inventories/${data.latestOpenInventory.id}`}>
                <Button size="sm">
                  Abrir &ldquo;{data.latestOpenInventory.name}&rdquo;
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <Link href="/">
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  Ir para Inventários
                </Button>
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <DashboardKpis selected={data.selectedInventory} />

          <CategoryDistribution
            categories={data.selectedInventory.categoryBreakdown}
          />

          <BalanceComparisonList
            timeline={data.closedTimeline}
            closedInventories={data.inventories}
          />
        </div>
      )}
    </div>
  );
}
