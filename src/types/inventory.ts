export type InventoryStatus = "OPEN" | "CLOSED";
export type ScannerMode = "continuous" | "quantity";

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
}

export interface InventoryDetailDTO extends InventorySummaryDTO {
  items: InventoryItemDTO[];
}
