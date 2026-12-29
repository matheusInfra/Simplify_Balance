"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Clock,
  Edit3,
  History,
  Minus,
  PackagePlus,
  Plus,
  ScanBarcode,
  Search,
  X,
  Zap,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { Scanner } from "@/components/Scanner";
import { ItemFormModal } from "@/components/ItemFormModal";
import { HistoryModal } from "@/components/HistoryModal";
import type { CategoryDTO, CountHistoryDTO, ItemDTO } from "@/types/inventory";

function formatShortTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function QuickCountPage() {
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [autoIncrement, setAutoIncrement] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [searchResults, setSearchResults] = useState<ItemDTO[]>([]);
  const [searching, setSearching] = useState(false);

  const [selectedItem, setSelectedItem] = useState<ItemDTO | null>(null);
  const [notFoundEan, setNotFoundEan] = useState<string | null>(null);
  const [adjusting, setAdjusting] = useState(false);

  const [exactValue, setExactValue] = useState("");
  const [exactReason, setExactReason] = useState("");

  const [recentHistory, setRecentHistory] = useState<CountHistoryDTO[]>([]);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemDTO | null>(null);
  const [prefillEan, setPrefillEan] = useState("");
  const [historyItem, setHistoryItem] = useState<ItemDTO | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/categories");
      if (res.ok) {
        setCategories(await res.json());
      }
    } catch {
      // silent
    }
  }, []);

  const loadRecentHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/history?limit=12");
      if (res.ok) {
        setRecentHistory(await res.json());
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    loadCategories();
    loadRecentHistory();
  }, [loadCategories, loadRecentHistory]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults([]);
      setNotFoundEan(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/items?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data: ItemDTO[] = await res.json();
          setSearchResults(data.slice(0, 8));
        }
      } catch {
        // aborted or network
      } finally {
        setSearching(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    if (selectedItem) {
      setExactValue(String(selectedItem.quantity));
    } else {
      setExactValue("");
      setExactReason("");
    }
  }, [selectedItem]);

  const applyAdjustment = useCallback(
    async (
      item: ItemDTO,
      mode: "delta" | "set",
      value: number,
      reason?: string
    ) => {
      setAdjusting(true);
      try {
        const res = await fetch(`/api/items/${item.id}/adjust`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, value, reason }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error ?? "Erro ao ajustar estoque", "error");
          return null;
        }

        setSelectedItem(data);
        setSearchResults((prev) =>
          prev.map((it) => (it.id === data.id ? data : it))
        );
        loadRecentHistory();

        const diff = data.quantity - item.quantity;
        if (diff !== 0) {
          const sign = diff > 0 ? `+${diff}` : String(diff);
          showToast(
            `${data.name}: ${sign} → ${data.quantity} ${data.unit}`,
            "success"
          );
        } else {
          showToast("Quantidade mantida sem alteração.", "info");
        }
        return data as ItemDTO;
      } catch {
        showToast("Falha de conexão ao ajustar quantidade.", "error");
        return null;
      } finally {
        setAdjusting(false);
      }
    },
    [loadRecentHistory, showToast]
  );

  const lookupByCode = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;

      setNotFoundEan(null);
      setSearching(true);
      try {
        const eanRes = await fetch(
          `/api/items/ean/${encodeURIComponent(code)}`
        );
        if (eanRes.ok) {
          const item: ItemDTO = await eanRes.json();
          setSelectedItem(item);
          setQuery("");
          setSearchResults([]);
          if (autoIncrement) {
            await applyAdjustment(item, "delta", 1, "Leitura rápida (+1)");
          } else {
            showToast(`Item encontrado: ${item.name}`, "info");
          }
          inputRef.current?.focus();
          return;
        }

        // Fallback to text search if not an exact EAN match
        const searchRes = await fetch(
          `/api/items?q=${encodeURIComponent(code)}`
        );
        if (searchRes.ok) {
          const matches: ItemDTO[] = await searchRes.json();
          if (matches.length === 1) {
            setSelectedItem(matches[0]);
            setQuery("");
            setSearchResults([]);
            if (autoIncrement) {
              await applyAdjustment(
                matches[0],
                "delta",
                1,
                "Contagem rápida (+1)"
              );
            }
            inputRef.current?.focus();
            return;
          }
          if (matches.length > 1) {
            setSearchResults(matches.slice(0, 8));
            return;
          }
        }

        setSelectedItem(null);
        setNotFoundEan(code);
      } catch {
        showToast("Erro ao buscar código.", "error");
      } finally {
        setSearching(false);
      }
    },
    [applyAdjustment, autoIncrement, showToast]
  );

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    await lookupByCode(query);
  }

  async function handleExactCountSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItem) return;
    const parsed = Number(exactValue);
    if (!Number.isInteger(parsed) || parsed < 0) {
      showToast("Informe um número inteiro maior ou igual a zero.", "error");
      return;
    }
    const updated = await applyAdjustment(
      selectedItem,
      "set",
      parsed,
      exactReason.trim() || "Contagem exata"
    );
    if (updated) {
      setExactReason("");
    }
  }

  async function selectFromHistory(itemId: string) {
    try {
      const res = await fetch(`/api/items/${itemId}`);
      if (res.ok) {
        const item: ItemDTO = await res.json();
        setSelectedItem(item);
        setNotFoundEan(null);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch {
      showToast("Não foi possível abrir o item.", "error");
    }
  }

  const isLowStock =
    selectedItem &&
    (selectedItem.quantity === 0 ||
      (selectedItem.minQuantity > 0 &&
        selectedItem.quantity <= selectedItem.minQuantity));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Contagem Rápida
          </h1>
          <p className="text-sm text-slate-500">
            Bipe o código EAN ou busque pelo nome para ajustar em segundos.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setEditingItem(null);
            setPrefillEan("");
            setItemModalOpen(true);
          }}
          className="self-start sm:self-auto"
        >
          <PackagePlus className="h-4 w-4 text-blue-600" />
          Novo item
        </Button>
      </div>

      {/* EAN / Manual Search Card */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
        <form onSubmit={handleFormSubmit} className="space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <ScanBarcode className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Bipe o EAN ou digite o nome do item..."
                autoFocus
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-11 pr-10 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSearchResults([]);
                    setNotFoundEan(null);
                    inputRef.current?.focus();
                  }}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <Button
              type="submit"
              size="lg"
              loading={searching}
              className="shrink-0 px-4"
              aria-label="Buscar"
            >
              <Search className="h-5 w-5 sm:mr-1" />
              <span className="hidden sm:inline">Buscar</span>
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => setScannerOpen(true)}
              className="shrink-0 px-3.5"
              title="Abrir scanner por câmera (Fase 2)"
              aria-label="Abrir scanner por câmera"
            >
              <Camera className="h-5 w-5 text-blue-600" />
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setAutoIncrement((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                autoIncrement
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Zap
                className={`h-3.5 w-3.5 ${
                  autoIncrement ? "text-emerald-600 fill-emerald-600" : "text-slate-400"
                }`}
              />
              <span>Modo bip (+1 automático)</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                  autoIncrement
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {autoIncrement ? "ON" : "OFF"}
              </span>
            </button>

            <span className="text-xs text-slate-400">
              Pressione <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">Enter</kbd> após bipar o código
            </span>
          </div>
        </form>

        {/* Live Search Results Dropdown */}
        {searchResults.length > 0 && (
          <div className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {searchResults.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItem(item);
                    setQuery("");
                    setSearchResults([]);
                    setNotFoundEan(null);
                  }}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {item.name}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {item.ean && (
                      <span className="font-mono text-[11px]">{item.ean}</span>
                    )}
                    {item.category && (
                      <Badge color={item.category.color} className="py-0 text-[11px]">
                        {item.category.name}
                      </Badge>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="mr-1 text-sm font-bold text-slate-800 tabular-nums">
                    {item.quantity}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      {item.unit}
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={adjusting || item.quantity <= 0}
                    onClick={() => applyAdjustment(item, "delta", -1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 cursor-pointer"
                    aria-label={`Remover 1 de ${item.name}`}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={adjusting}
                    onClick={() => applyAdjustment(item, "delta", 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
                    aria-label={`Adicionar 1 a ${item.name}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Not Found Prompt */}
        {notFoundEan && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-amber-950">
                Nenhum item encontrado para &ldquo;{notFoundEan}&rdquo;
              </p>
              <p className="text-xs text-amber-800">
                Deseja cadastrar este item agora no inventário?
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setEditingItem(null);
                setPrefillEan(/^[0-9A-Za-z\-]+$/.test(notFoundEan) ? notFoundEan : "");
                setItemModalOpen(true);
              }}
            >
              <PackagePlus className="h-4 w-4" />
              Cadastrar agora
            </Button>
          </div>
        )}
      </section>

      {/* Active Item Counting Panel */}
      {selectedItem ? (
        <section className="overflow-hidden rounded-2xl border-2 border-blue-200 bg-white shadow-sm">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-blue-50/40 px-4 py-4 sm:px-6">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                {selectedItem.category && (
                  <Badge color={selectedItem.category.color}>
                    {selectedItem.category.name}
                  </Badge>
                )}
                {selectedItem.ean && (
                  <span className="rounded-md bg-white/90 px-2 py-0.5 font-mono text-xs text-slate-600 border border-slate-200/80">
                    EAN {selectedItem.ean}
                  </span>
                )}
                {isLowStock && (
                  <Badge variant="danger">
                    <AlertTriangle className="h-3 w-3" />
                    {selectedItem.quantity === 0 ? "Sem estoque" : "Estoque baixo"}
                  </Badge>
                )}
              </div>

              <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
                {selectedItem.name}
              </h2>
              {selectedItem.notes && (
                <p className="text-xs text-slate-500">{selectedItem.notes}</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              aria-label="Fechar item selecionado"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-600 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-5 p-4 sm:p-6">
            {/* Big Quantity Display + Primary +/- Controls */}
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
              <div className="text-center sm:text-left">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Quantidade atual
                </p>
                <div className="mt-1 flex items-baseline justify-center gap-2 sm:justify-start">
                  <span className="text-5xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                    {selectedItem.quantity}
                  </span>
                  <span className="text-lg font-medium text-slate-500">
                    {selectedItem.unit}
                  </span>
                </div>
                {selectedItem.minQuantity > 0 && (
                  <p className="mt-1 text-xs text-slate-500">
                    Mínimo definido: {selectedItem.minQuantity} {selectedItem.unit}
                  </p>
                )}
              </div>

              {/* Fast Delta Buttons */}
              <div className="grid w-full grid-cols-5 gap-2 sm:w-auto">
                <Button
                  variant="secondary"
                  size="lg"
                  disabled={adjusting || selectedItem.quantity < 5}
                  onClick={() => applyAdjustment(selectedItem, "delta", -5)}
                  className="font-bold text-rose-600 hover:bg-rose-50 hover:border-rose-200 tabular-nums px-2"
                >
                  -5
                </Button>
                <Button
                  variant="danger"
                  size="lg"
                  disabled={adjusting || selectedItem.quantity <= 0}
                  onClick={() => applyAdjustment(selectedItem, "delta", -1)}
                  className="font-bold tabular-nums px-2"
                >
                  -1
                </Button>
                <Button
                  variant="success"
                  size="lg"
                  disabled={adjusting}
                  onClick={() => applyAdjustment(selectedItem, "delta", 1)}
                  className="font-bold tabular-nums px-2"
                >
                  +1
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  disabled={adjusting}
                  onClick={() => applyAdjustment(selectedItem, "delta", 5)}
                  className="font-bold text-emerald-700 hover:bg-emerald-50 hover:border-emerald-200 tabular-nums px-2"
                >
                  +5
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  disabled={adjusting}
                  onClick={() => applyAdjustment(selectedItem, "delta", 10)}
                  className="font-bold text-emerald-700 hover:bg-emerald-50 hover:border-emerald-200 tabular-nums px-2"
                >
                  +10
                </Button>
              </div>
            </div>

            {/* Exact Count Override */}
            <form
              onSubmit={handleExactCountSubmit}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5"
            >
              <p className="mb-2 text-xs font-semibold text-slate-700">
                Definir contagem exata
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={exactValue}
                  onChange={(e) => setExactValue(e.target.value)}
                  placeholder="Nova qtd"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:w-28"
                />
                <input
                  type="text"
                  value={exactReason}
                  onChange={(e) => setExactReason(e.target.value)}
                  placeholder="Motivo opcional (ex: Inventário semanal)"
                  className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <Button
                  type="submit"
                  size="sm"
                  loading={adjusting}
                  className="h-10 px-4"
                >
                  <Check className="h-4 w-4" />
                  Aplicar
                </Button>
              </div>
            </form>

            {/* Secondary Item Actions */}
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setHistoryItem(selectedItem)}
              >
                <History className="h-4 w-4" />
                Histórico
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEditingItem(selectedItem);
                  setPrefillEan("");
                  setItemModalOpen(true);
                }}
              >
                <Edit3 className="h-4 w-4" />
                Editar item
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <ScanBarcode className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-sm font-semibold text-slate-900">
            Pronto para contar
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
            Digite o nome de um produto, bipe o código de barras EAN no campo
            acima ou clique no ícone de câmera para simular uma leitura.
          </p>
        </section>
      )}

      {/* Recent Activity Feed */}
      <section className="rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-slate-900">
              Últimas movimentações
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            {recentHistory.length} recentes
          </span>
        </div>

        {recentHistory.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-slate-500">
            Nenhuma contagem registrada ainda.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentHistory.map((entry) => {
              const positive = entry.delta > 0;
              const negative = entry.delta < 0;

              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => selectFromHistory(entry.itemId)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 sm:px-5 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {entry.item?.name ?? "Item"}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {entry.reason || "Ajuste"} •{" "}
                        {formatShortTime(entry.createdAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="hidden items-center gap-1 text-xs text-slate-500 tabular-nums sm:inline-flex">
                        {entry.previousQuantity}
                        <ArrowRight className="h-3 w-3" />
                        <strong className="text-slate-800">
                          {entry.newQuantity}
                        </strong>
                      </span>
                      <span
                        className={`min-w-[3rem] rounded-lg px-2 py-1 text-center text-xs font-bold tabular-nums ${
                          positive
                            ? "bg-emerald-50 text-emerald-700"
                            : negative
                              ? "bg-rose-50 text-rose-700"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {positive ? `+${entry.delta}` : entry.delta}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Scanner
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          lookupByCode(code);
        }}
      />

      <ItemFormModal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        categories={categories}
        item={editingItem}
        initialEan={prefillEan}
        onSaved={(saved) => {
          setSelectedItem(saved);
          setNotFoundEan(null);
          setQuery("");
          loadRecentHistory();
          showToast(
            editingItem
              ? `Item "${saved.name}" atualizado.`
              : `Item "${saved.name}" cadastrado!`,
            "success"
          );
        }}
      />

      <HistoryModal item={historyItem} onClose={() => setHistoryItem(null)} />
    </div>
  );
}
