"use client";

import { formatBRL } from "@/lib/currency";
import {
  buildPdfReportData,
  type PdfReportFilter,
} from "@/lib/pdf-report-data";
import type { InventoryDetailDTO } from "@/types/inventory";

type RGB = [number, number, number];

const COLORS = {
  primary: [37, 99, 235] as RGB, // blue-600
  ink: [15, 23, 42] as RGB, // slate-900
  text: [51, 65, 85] as RGB, // slate-700
  muted: [100, 116, 139] as RGB, // slate-500
  border: [226, 232, 240] as RGB, // slate-200
  softBg: [248, 250, 252] as RGB, // slate-50
  white: [255, 255, 255] as RGB,
  emerald: [5, 150, 105] as RGB, // emerald-600
  rose: [225, 29, 72] as RGB, // rose-600
  amber: [217, 119, 6] as RGB, // amber-600
};

function signedDelta(n: number, suffix = ""): string {
  const prefix = n > 0 ? "+" : "";
  return `${prefix}${n}${suffix}`;
}

function signedMoney(n: number): string {
  if (n > 0) return `+${formatBRL(n)}`;
  return formatBRL(n);
}

/**
 * Gera e baixa o Relatório Executivo de Fechamento de Inventário em PDF (vetorial).
 * Carrega `jspdf` e `jspdf-autotable` sob demanda via dynamic import (zero impacto no bundle inicial).
 */
export async function downloadInventoryPdfReport(
  inventory: InventoryDetailDTO,
  filter: PdfReportFilter = "all"
): Promise<string> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const data = buildPdfReportData(inventory, filter);
  const { review } = data;

  const doc = new jsPDF({
    orientation: data.orientation,
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;

  // === 1. CABEÇALHO DO PROCEDIMENTO ===
  doc.setFillColor(...COLORS.primary);
  doc.rect(0, 0, pageWidth, 3, "F");

  let cursorY = 12;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.primary);
  doc.text("SIMPLIFY BALANCE", margin, cursorY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.muted);
  const procTag = data.isComparative
    ? "Auditoria Comparativa (Antes x Depois)"
    : "Contagem Consolidada";
  doc.text(
    `${procTag}  |  Ref. #${data.shortCode}  |  ${data.statusLabel}`,
    pageWidth - margin,
    cursorY,
    { align: "right" }
  );

  cursorY += 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...COLORS.ink);
  const titleSuffix =
    filter === "divergences" && data.isComparative
      ? " — Somente Divergências"
      : "";
  doc.text(`${data.inventoryName}${titleSuffix}`, margin, cursorY);

  cursorY += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.muted);
  doc.text(
    `Abertura: ${data.openedAtLabel}   •   Fechamento: ${data.closedAtLabel}   •   Duração: ${data.durationLabel}`,
    margin,
    cursorY
  );

  cursorY += 4;
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  doc.line(margin, cursorY, pageWidth - margin, cursorY);
  cursorY += 5;

  // === 2. RESUMO EXECUTIVO (FAIXA DE 4 KPIs) ===
  const kpiHeight = 22;
  const colWidth = contentWidth / 4;

  doc.setFillColor(...COLORS.softBg);
  doc.setDrawColor(...COLORS.border);
  doc.roundedRect(margin, cursorY, contentWidth, kpiHeight, 2, 2, "FD");

  for (let i = 1; i < 4; i++) {
    const x = margin + colWidth * i;
    doc.line(x, cursorY + 3, x, cursorY + kpiHeight - 3);
  }

  const drawKpi = (
    idx: number,
    label: string,
    mainValue: string,
    subText: string,
    subColor: RGB = COLORS.muted
  ) => {
    const x = margin + colWidth * idx + 4;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.muted);
    doc.text(label.toUpperCase(), x, cursorY + 6);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(...COLORS.ink);
    doc.text(mainValue, x, cursorY + 13);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...subColor);
    doc.text(subText, x, cursorY + 18.5);
  };

  // KPI 1: Unidades / SKUs
  if (data.isComparative) {
    drawKpi(
      0,
      "Unidades Contadas",
      `${review.prevUnits} -> ${review.totalUnits} un`,
      `${signedDelta(review.unitsDelta, " un")} (${review.totalItems} SKUs)`,
      review.unitsDelta > 0
        ? COLORS.emerald
        : review.unitsDelta < 0
          ? COLORS.rose
          : COLORS.muted
    );
  } else {
    drawKpi(
      0,
      "Estoque Contado",
      `${review.totalUnits} un`,
      `${review.totalItems} ${review.totalItems === 1 ? "item (SKU)" : "itens (SKUs)"}`
    );
  }

  // KPI 2: Patrimônio Custo
  if (data.isComparative) {
    const pctStr =
      review.costDeltaPct !== null
        ? ` (${signedDelta(review.costDeltaPct, "%")})`
        : "";
    drawKpi(
      1,
      "Patrimônio (Custo)",
      formatBRL(review.totalCost),
      `Antes ${formatBRL(review.prevCost)} | ${signedMoney(review.costDelta)}${pctStr}`,
      review.costDelta > 0
        ? COLORS.emerald
        : review.costDelta < 0
          ? COLORS.rose
          : COLORS.muted
    );
  } else {
    drawKpi(
      1,
      "Patrimônio (Custo)",
      formatBRL(review.totalCost),
      "Snapshot de custo na contagem"
    );
  }

  // KPI 3: Potencial de Venda + Lucro
  const marginLabel =
    review.marginPct !== null ? ` (${review.marginPct.toFixed(1)}%)` : "";
  drawKpi(
    2,
    "Potencial (Venda)",
    formatBRL(review.totalSale),
    `Lucro est.: ${formatBRL(review.estimatedProfit)}${marginLabel}`,
    review.estimatedProfit >= 0 ? COLORS.emerald : COLORS.rose
  );

  // KPI 4: IRA (Acuracidade) ou Pendências
  if (data.isComparative && data.iraPct !== null) {
    drawKpi(
      3,
      "Acuracidade (IRA)",
      `${data.iraPct.toFixed(1)}%`,
      `Iguais: ${data.matchedCount} | Div: ${review.divergentCount} | Pend: ${review.pendingCount}`,
      data.iraPct >= 95
        ? COLORS.emerald
        : data.iraPct >= 80
          ? COLORS.amber
          : COLORS.rose
    );
  } else {
    drawKpi(
      3,
      "Categorias / Alertas",
      `${review.categoryBreakdown.length} cat.`,
      review.pendingCount > 0 || review.unpricedCount > 0
        ? `Zerados: ${review.pendingCount} | Sem preço: ${review.unpricedCount}`
        : "Todos itens precificados"
    );
  }

  cursorY += kpiHeight + 7;

  const getLastY = () =>
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? cursorY;

  // === 3. RESUMO POR CATEGORIA ===
  if (review.categoryBreakdown.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.ink);
    doc.text("Resumo por Categoria", margin, cursorY);
    cursorY += 2.5;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 8,
        cellPadding: 2.2,
        textColor: COLORS.text,
        lineColor: COLORS.border,
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: COLORS.softBg,
        textColor: COLORS.ink,
        fontStyle: "bold",
      },
      head: [
        [
          "Categoria",
          "SKUs",
          "Unidades",
          "% Estoque",
          "Total Custo",
          "Total Venda",
        ],
      ],
      body: review.categoryBreakdown.map((cat) => [
        cat.name,
        String(cat.skus),
        String(cat.units),
        `${cat.percentage.toFixed(1)}%`,
        formatBRL(cat.totalCost),
        formatBRL(cat.totalSale),
      ]),
      columnStyles: {
        1: { halign: "right" },
        2: { halign: "right" },
        3: { halign: "right" },
        4: { halign: "right", fontStyle: "bold" },
        5: { halign: "right" },
      },
    });

    cursorY = getLastY() + 6;
  }

  // === 3B. TOP 5 MAIORES DIVERGÊNCIAS (QUANDO COMPARATIVO) ===
  if (data.isComparative && data.topDivergences.length > 0) {
    if (cursorY > pageHeight - 45) {
      doc.addPage();
      cursorY = 14;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.ink);
    doc.text(
      `Maiores Divergências por Impacto Financeiro (Top ${data.topDivergences.length})`,
      margin,
      cursorY
    );
    cursorY += 2.5;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin },
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 8,
        cellPadding: 2.2,
        textColor: COLORS.text,
        lineColor: COLORS.border,
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [254, 242, 242], // rose-50
        textColor: COLORS.ink,
        fontStyle: "bold",
      },
      head: [
        [
          "Produto",
          "Categoria",
          "Antes",
          "Contado",
          "Divergência",
          "Impacto Custo",
        ],
      ],
      body: data.topDivergences.map((row) => [
        row.item.product.name,
        row.item.product.category?.name ?? "Sem categoria",
        row.item.previousQty !== null ? String(row.item.previousQty) : "—",
        String(row.item.quantity),
        row.delta !== null ? signedDelta(row.delta) : "Novo",
        signedMoney(row.costImpact),
      ]),
      columnStyles: {
        2: { halign: "right" },
        3: { halign: "right", fontStyle: "bold" },
        4: { halign: "right", fontStyle: "bold" },
        5: { halign: "right", fontStyle: "bold" },
      },
      didParseCell: (hookData) => {
        if (hookData.section !== "body") return;
        const row = data.topDivergences[hookData.row.index];
        if (!row) return;
        if (hookData.column.index === 4 && row.delta !== null) {
          hookData.cell.styles.textColor =
            row.delta > 0 ? COLORS.primary : COLORS.rose;
        }
        if (hookData.column.index === 5) {
          hookData.cell.styles.textColor =
            row.costImpact > 0
              ? COLORS.emerald
              : row.costImpact < 0
                ? COLORS.rose
                : COLORS.muted;
        }
      },
    });

    cursorY = getLastY() + 7;
  }

  // === 4. TABELA DETALHADA ITEM A ITEM ===
  if (cursorY > pageHeight - 40) {
    doc.addPage();
    cursorY = 14;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.ink);
  const tableTitle =
    filter === "divergences" && data.isComparative
      ? `Detalhamento de Divergências e Pendentes (${data.tableRows.length} itens)`
      : `Detalhamento Item a Item (${data.tableRows.length} itens)`;
  doc.text(tableTitle, margin, cursorY);
  cursorY += 2.5;

  if (data.isComparative) {
    const bodyRows = data.tableRows.map((row) => {
      const code =
        row.item.product.ean ?? row.item.product.internalCode ?? "—";
      const lineSale = row.item.quantity * row.item.unitSale;
      const divStr =
        row.status === "pending"
          ? `${signedDelta(row.delta ?? 0)} (Pend.)`
          : row.delta !== null
            ? row.delta === 0
              ? "Igual"
              : signedDelta(row.delta)
            : "Novo";

      return [
        code,
        row.item.product.name,
        row.item.product.category?.name ?? "Sem cat.",
        row.item.previousQty !== null ? String(row.item.previousQty) : "—",
        String(row.item.quantity),
        divStr,
        formatBRL(row.item.unitCost),
        formatBRL(row.item.unitSale),
        formatBRL(row.lineCost),
        formatBRL(lineSale),
        signedMoney(row.costImpact),
      ];
    });

    const totalTableUnits = data.tableRows.reduce(
      (s, r) => s + r.item.quantity,
      0
    );
    const totalTablePrev = data.tableRows.reduce(
      (s, r) => s + (r.item.previousQty ?? 0),
      0
    );
    const totalTableCost = data.tableRows.reduce((s, r) => s + r.lineCost, 0);
    const totalTableSale = data.tableRows.reduce(
      (s, r) => s + r.item.quantity * r.item.unitSale,
      0
    );
    const totalTableImpact = data.tableRows.reduce(
      (s, r) => s + r.costImpact,
      0
    );

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin, bottom: 16 },
      theme: "striped",
      showHead: "everyPage",
      rowPageBreak: "avoid",
      styles: {
        font: "helvetica",
        fontSize: 7.4,
        cellPadding: 2,
        textColor: COLORS.text,
        lineColor: COLORS.border,
        lineWidth: 0.15,
      },
      headStyles: {
        fillColor: COLORS.ink,
        textColor: COLORS.white,
        fontStyle: "bold",
        fontSize: 7.4,
      },
      alternateRowStyles: {
        fillColor: COLORS.softBg,
      },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: COLORS.ink,
        fontStyle: "bold",
        fontSize: 7.6,
      },
      head: [
        [
          "Código",
          "Produto",
          "Categoria",
          "Antes",
          "Cont.",
          "Diverg.",
          "Custo Un.",
          "Venda Un.",
          "Tot. Custo",
          "Tot. Venda",
          "Impacto",
        ],
      ],
      body: bodyRows,
      foot: [
        [
          "",
          `TOTAIS (${data.tableRows.length} itens)`,
          "",
          String(totalTablePrev),
          String(totalTableUnits),
          signedDelta(totalTableUnits - totalTablePrev),
          "",
          "",
          formatBRL(totalTableCost),
          formatBRL(totalTableSale),
          signedMoney(totalTableImpact),
        ],
      ],
      columnStyles: {
        0: { cellWidth: 26 },
        1: { cellWidth: "auto" },
        2: { cellWidth: 24 },
        3: { halign: "right", cellWidth: 13 },
        4: { halign: "right", fontStyle: "bold", cellWidth: 13 },
        5: { halign: "right", fontStyle: "bold", cellWidth: 20 },
        6: { halign: "right", cellWidth: 21 },
        7: { halign: "right", cellWidth: 21 },
        8: { halign: "right", fontStyle: "bold", cellWidth: 23 },
        9: { halign: "right", cellWidth: 23 },
        10: { halign: "right", fontStyle: "bold", cellWidth: 23 },
      },
      didParseCell: (hookData) => {
        if (hookData.section !== "body") return;
        const row = data.tableRows[hookData.row.index];
        if (!row) return;

        if (hookData.column.index === 5) {
          if (row.status === "pending") {
            hookData.cell.styles.textColor = COLORS.amber;
          } else if (row.status === "matched") {
            hookData.cell.styles.textColor = COLORS.emerald;
          } else if (row.delta !== null) {
            hookData.cell.styles.textColor =
              row.delta > 0 ? COLORS.primary : COLORS.rose;
          }
        }
        if (hookData.column.index === 10) {
          hookData.cell.styles.textColor =
            row.costImpact > 0
              ? COLORS.emerald
              : row.costImpact < 0
                ? COLORS.rose
                : COLORS.muted;
        }
      },
    });
  } else {
    const bodyRows = data.tableRows.map((row) => {
      const code =
        row.item.product.ean ?? row.item.product.internalCode ?? "—";
      const lineSale = row.item.quantity * row.item.unitSale;
      return [
        code,
        row.item.product.name,
        row.item.product.category?.name ?? "Sem cat.",
        String(row.item.quantity),
        formatBRL(row.item.unitCost),
        formatBRL(row.item.unitSale),
        formatBRL(row.lineCost),
        formatBRL(lineSale),
      ];
    });

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin, bottom: 16 },
      theme: "striped",
      showHead: "everyPage",
      rowPageBreak: "avoid",
      styles: {
        font: "helvetica",
        fontSize: 7.8,
        cellPadding: 2.2,
        textColor: COLORS.text,
        lineColor: COLORS.border,
        lineWidth: 0.15,
      },
      headStyles: {
        fillColor: COLORS.ink,
        textColor: COLORS.white,
        fontStyle: "bold",
      },
      alternateRowStyles: {
        fillColor: COLORS.softBg,
      },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: COLORS.ink,
        fontStyle: "bold",
      },
      head: [
        [
          "Código",
          "Produto",
          "Categoria",
          "Qtd",
          "Custo Un.",
          "Venda Un.",
          "Tot. Custo",
          "Tot. Venda",
        ],
      ],
      body: bodyRows,
      foot: [
        [
          "",
          `TOTAIS (${review.totalItems} SKUs)`,
          "",
          String(review.totalUnits),
          "",
          "",
          formatBRL(review.totalCost),
          formatBRL(review.totalSale),
        ],
      ],
      columnStyles: {
        0: { cellWidth: 26 },
        1: { cellWidth: "auto" },
        2: { cellWidth: 24 },
        3: { halign: "right", fontStyle: "bold", cellWidth: 13 },
        4: { halign: "right", cellWidth: 21 },
        5: { halign: "right", cellWidth: 21 },
        6: { halign: "right", fontStyle: "bold", cellWidth: 24 },
        7: { halign: "right", cellWidth: 24 },
      },
    });
  }

  // === 5. BLOCO DE OBSERVAÇÕES E ASSINATURAS ===
  cursorY = getLastY() + 12;
  if (cursorY > pageHeight - 38) {
    doc.addPage();
    cursorY = 20;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.ink);
  doc.text("Observações da Conferência:", margin, cursorY);

  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.25);
  doc.line(margin, cursorY + 6, pageWidth - margin, cursorY + 6);
  doc.line(margin, cursorY + 12, pageWidth - margin, cursorY + 12);

  const sigY = cursorY + 26;
  const sigWidth = (contentWidth - 20) / 2;

  doc.setDrawColor(...COLORS.muted);
  doc.setLineWidth(0.3);
  doc.line(margin, sigY, margin + sigWidth, sigY);
  doc.line(margin + sigWidth + 20, sigY, pageWidth - margin, sigY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.text("Responsável pela Contagem", margin + sigWidth / 2, sigY + 4.5, {
    align: "center",
  });
  doc.text(
    "Conferente / Gerência",
    margin + sigWidth + 20 + sigWidth / 2,
    sigY + 4.5,
    { align: "center" }
  );

  // === 6. RODAPÉ COM PAGINAÇÃO EM TODAS AS PÁGINAS ===
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.2);
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.muted);
    doc.text(
      `Simplify Balance  •  Emitido em ${data.generatedAtLabel}`,
      margin,
      pageHeight - 6.5
    );
    doc.text(`Página ${p} de ${pageCount}`, pageWidth - margin, pageHeight - 6.5, {
      align: "right",
    });
  }

  doc.save(data.filename);
  return data.filename;
}
