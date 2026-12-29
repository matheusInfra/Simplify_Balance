export interface CategoryDTO {
  id: string;
  name: string;
  color: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    items: number;
  };
}

export interface CountHistoryDTO {
  id: string;
  itemId: string;
  previousQuantity: number;
  newQuantity: number;
  delta: number;
  reason: string | null;
  createdAt: string;
  item?: {
    id: string;
    name: string;
    ean: string | null;
    unit: string;
  };
}

export interface ItemDTO {
  id: string;
  name: string;
  ean: string | null;
  quantity: number;
  minQuantity: number;
  unit: string;
  notes: string | null;
  categoryId: string | null;
  category: {
    id: string;
    name: string;
    color: string;
  } | null;
  history?: CountHistoryDTO[];
  createdAt: string;
  updatedAt: string;
}
