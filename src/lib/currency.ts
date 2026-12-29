export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(safe);
}

/**
 * Converte string de entrada (ex: "12,50", "R$ 1.250,90", "12.50") em número.
 */
export function parseCurrencyInput(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  // Remove R$ e espaços
  const cleaned = trimmed.replace(/[R$\s]/g, "");

  // Se houver vírgula, formato pt-BR (pontos são milhares, vírgula é decimal)
  if (cleaned.includes(",")) {
    const normalized = cleaned.replace(/\./g, "").replace(",", ".");
    const num = Number.parseFloat(normalized);
    return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) / 100 : 0;
  }

  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) / 100 : 0;
}

/**
 * Formata centavos em máscara "0,00" para inputs monetários amigáveis.
 */
export function formatCentsMask(rawDigits: string): string {
  const digits = rawDigits.replace(/\D/g, "");
  if (!digits) return "0,00";
  const cents = Number.parseInt(digits, 10);
  const value = cents / 100;
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function numberToMask(value: number): string {
  const safe = Number.isFinite(value) && value >= 0 ? value : 0;
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function calculateMargin(costPrice: number, salePrice: number) {
  if (costPrice <= 0 || salePrice <= 0) {
    return null;
  }
  const profit = salePrice - costPrice;
  const marginPct = (profit / salePrice) * 100;
  const markupPct = (profit / costPrice) * 100;
  return {
    profit,
    marginPct,
    markupPct,
  };
}
