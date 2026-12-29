export type InventoryStatus = "OPEN" | "CLOSED";
export type ScannerMode = "continuous" | "quantity";
export type InventoryFilterMode = "all" | "pending" | "divergent";
export type InventorySortMode = "recent" | "value_desc" | "category" | "alpha";

export interface CategoryDTO {
  id: string;
  name: string;
  color: string;
  createdAt: string;
  _count?: {
    products: number;
  };
}

export interface ProductDTO {
  id: string;
  name: string;
  ean: string | null;
  internalCode: string | null;
  costPrice: number;
  salePrice: number;
  categoryId: string | null;
  category: {
    id: string;
    name: string;
    color: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryItemDTO {
  id: string;
  inventoryId: string;
  productId: string;
  quantity: number;
  previousQty: number | null;
  unitCost: number;
  unitSale: number;
  updatedAt: string;
  product: ProductDTO;
}

export interface InventorySummaryDTO {
  id: string;
  name: string;
  status: InventoryStatus;
  createdAt: string;
  closedAt: string | null;
  totalItems: number;
  totalUnits: number;
  totalCost: number;
  totalSale: number;
}

export interface InventoryDetailDTO extends InventorySummaryDTO {
  items: InventoryItemDTO[];
}

export interface CsvImportSummaryDTO {
  created: number;
  updated: number;
  categoriesCreated: number;
  skipped: number;
  errors: string[];
}

export interface CategoryDistributionDTO {
  id: string;
  name: string;
  color: string;
  skus: number;
  units: number;
  percentage: number;
  totalCost: number;
  totalSale: number;
}

export interface BalanceTimelineEntryDTO {
  id: string;
  name: string;
  date: string;
  totalItems: number;
  totalUnits: number;
  totalCost: number;
  totalSale: number;
  estimatedProfit: number;
  previous: {
    id: string;
    name: string;
    totalUnits: number;
    totalCost: number;
    totalSale: number;
    unitsDelta: number;
    unitsDeltaPct: number | null;
    costDelta: number;
    costDeltaPct: number | null;
  } | null;
}

export interface DashboardDataDTO {
  /** Apenas inventários finalizados (CLOSED), elegíveis para KPIs e comparativos */
  inventories: InventorySummaryDTO[];
  openInventoriesCount: number;
  latestOpenInventory: {
    id: string;
    name: string;
  } | null;
  selectedInventory: {
    id: string;
    name: string;
    status: InventoryStatus;
    createdAt: string;
    closedAt: string | null;
    totalItems: number;
    totalUnits: number;
    totalCost: number;
    totalSale: number;
    estimatedProfit: number;
    marginPct: number | null;
    categoryBreakdown: CategoryDistributionDTO[];
  } | null;
  closedTimeline: BalanceTimelineEntryDTO[];
}

export interface ErpInventoryImportResultDTO {
  inventory: InventorySummaryDTO;
  matchedItems: number;
  createdProducts: number;
  unmatchedCodes: string[];
  skipped: number;
  errors: string[];
}
