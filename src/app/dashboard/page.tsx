"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Loader2, Plus } from "lucide-react";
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
      {/* Header + Seletor de Inventário */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Patrimônio em estoque, distribuição por categoria e evolução dos
            balanços.
          </p>
        </div>

        {data && data.inventories.length > 0 && (
          <div className="w-full sm:w-72">
            <label htmlFor="dashboard-inv-select" className="sr-only">
              Filtrar por inventário
            </label>
            <select
              id="dashboard-inv-select"
              value={selectedId}
              onChange={(e) => handleSelectInventory(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 shadow-2xs hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {data.inventories.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.status === "OPEN" ? "[Aberto] " : ""}
                  {inv.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading && !data ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          <span className="text-sm">Calculando indicadores...</span>
        </div>
      ) : !data || !data.selectedInventory ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <BarChart3 className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            Sem dados para exibir ainda
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
            Crie e conte seu primeiro inventário para visualizar patrimônio,
            margem e comparativos aqui.
          </p>
          <Link href="/" className="mt-5 inline-block">
            <Button>
              <Plus className="h-4 w-4" />
              Ir para Meus Inventários
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          <DashboardKpis selected={data.selectedInventory} />

          <CategoryDistribution
            categories={data.selectedInventory.categoryBreakdown}
          />

          <BalanceComparisonList
            timeline={data.closedTimeline}
            allInventories={data.inventories}
          />
        </div>
      )}
    </div>
  );
}
