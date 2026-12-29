import {
  computeCloseReview,
  round2,
  type CloseReviewSummary,
  type ReviewItemRow,
} from "@/lib/inventory-calculations";
import type { InventoryDetailDTO } from "@/types/inventory";

export type PdfReportFilter = "all" | "divergences";

export interface PdfReportViewModel {
  inventoryId: string;
  shortCode: string;
  inventoryName: string;
  statusLabel: string;
  isComparative: boolean;
  orientation: "landscape" | "portrait";
  filter: PdfReportFilter;
  openedAtLabel: string;
  closedAtLabel: string;
  durationLabel: string;
  generatedAtLabel: string;
  filename: string;
  /** Inventory Record Accuracy (% de itens com previousQty onde quantity === previousQty) */
  iraPct: number | null;
  matchedCount: number;
  evaluatedWithHistoryCount: number;
  review: CloseReviewSummary;
  topDivergences: ReviewItemRow[];
  tableRows: ReviewItemRow[];
}

export function formatPdfDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDuration(
  startIso: string,
  endIso: string | null | undefined
): string {
  if (!endIso) return "Em andamento";
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return "—";
  }

  const totalMinutes = Math.floor((endMs - startMs) / 60_000);
  if (totalMinutes < 1) return "< 1 min";

  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;

  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  }
  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
  }
  return `${mins} min`;
}

function slugify(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "inventario"
  );
}

/**
 * Monta o ViewModel completo e determinístico para o relatório PDF,
 * garantindo 100% de paridade numérica com a Conferência Pré-Encerramento e o CSV.
 */
export function buildPdfReportData(
  inventory: InventoryDetailDTO,
  filter: PdfReportFilter = "all",
  nowDate: Date = new Date()
): PdfReportViewModel {
  const review = computeCloseReview(inventory.items);
  const isComparative = review.hasHistory;

  const withHistoryRows = review.rows.filter(
    (r) => r.item.previousQty !== null
  );
  const matchedCount = withHistoryRows.filter(
    (r) => r.status === "matched"
  ).length;
  const evaluatedWithHistoryCount = withHistoryRows.length;
  const iraPct =
    evaluatedWithHistoryCount > 0
      ? round2((matchedCount / evaluatedWithHistoryCount) * 100)
      : null;

  // Top 5 maiores divergências por impacto financeiro absoluto (ou delta absoluto como desempate)
  const topDivergences = review.rows
    .filter(
      (r) =>
        r.status === "divergent" ||
        (isComparative && r.status === "pending")
    )
    .sort(
      (a, b) =>
        Math.abs(b.costImpact) - Math.abs(a.costImpact) ||
        Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0)
    )
    .slice(0, 5);

  // Ordenação alfabética limpa por categoria e nome do produto para facilitar auditoria impressa
  const sortedRows = [...review.rows].sort((a, b) => {
    const catA = a.item.product.category?.name ?? "zzz";
    const catB = b.item.product.category?.name ?? "zzz";
    const catCmp = catA.localeCompare(catB, "pt-BR");
    if (catCmp !== 0) return catCmp;
    return a.item.product.name.localeCompare(b.item.product.name, "pt-BR");
  });

  const tableRows =
    filter === "divergences" && isComparative
      ? sortedRows.filter(
          (r) => r.status === "divergent" || r.status === "pending"
        )
      : sortedRows;

  const prefix =
    filter === "divergences" && isComparative
      ? "divergencias"
      : "relatorio";

  return {
    inventoryId: inventory.id,
    shortCode: inventory.id.slice(-8).toUpperCase(),
    inventoryName: inventory.name,
    statusLabel: inventory.status === "CLOSED" ? "FINALIZADO" : "EM ANDAMENTO",
    isComparative,
    orientation: isComparative ? "landscape" : "portrait",
    filter,
    openedAtLabel: formatPdfDateTime(inventory.createdAt),
    closedAtLabel: formatPdfDateTime(inventory.closedAt),
    durationLabel: formatDuration(inventory.createdAt, inventory.closedAt),
    generatedAtLabel: formatPdfDateTime(nowDate.toISOString()),
    filename: `${prefix}-${slugify(inventory.name)}.pdf`,
    iraPct,
    matchedCount,
    evaluatedWithHistoryCount,
    review,
    topDivergences,
    tableRows,
  };
}
