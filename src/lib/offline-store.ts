import type { ProductDTO } from "@/types/inventory";

export type OutboxOpType = "upsert_item" | "remove_item";

export interface OutboxOperation {
  /** UUID único usado também como X-Idempotency-Key no servidor */
  id: string;
  inventoryId: string;
  type: OutboxOpType;
  productId: string;
  mode?: "add" | "set";
  quantity?: number;
  createdAt: string;
  retryCount: number;
  lastError?: string;
}

const DB_NAME = "simplify-balance-offline";
const DB_VERSION = 1;
const STORE_CATALOG = "catalog_products";
const STORE_OUTBOX = "sync_outbox";

// Fallback em memória para SSR ou navegadores sem IndexedDB
const memoryCatalog = new Map<string, ProductDTO>();
const memoryOutbox = new Map<string, OutboxOperation>();

function hasIndexedDb(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CATALOG)) {
        db.createObjectStore(STORE_CATALOG, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
        const outbox = db.createObjectStore(STORE_OUTBOX, { keyPath: "id" });
        outbox.createIndex("by_inventory", "inventoryId", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbTransactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `op-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// === Funções puras de busca no cache local do catálogo ===

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function matchProductByCode(
  products: ProductDTO[],
  rawCode: string
): ProductDTO | null {
  const clean = rawCode.trim();
  if (!clean) return null;
  const upper = clean.toUpperCase();

  return (
    products.find(
      (p) =>
        p.ean === clean ||
        p.id === clean ||
        (p.internalCode !== null && p.internalCode.toUpperCase() === upper)
    ) ?? null
  );
}

export function searchProductsInCatalog(
  products: ProductDTO[],
  rawQuery: string
): ProductDTO[] {
  const clean = rawQuery.trim();
  if (!clean) return [];
  const normQ = normalize(clean);
  const upperQ = clean.toUpperCase();

  const matches = products.filter((p) => {
    if (normalize(p.name).includes(normQ)) return true;
    if (p.ean && normalize(p.ean).includes(normQ)) return true;
    if (p.internalCode && normalize(p.internalCode).includes(normQ)) return true;
    if (p.category && normalize(p.category.name).includes(normQ)) return true;
    return false;
  });

  matches.sort((a, b) => {
    const aExact =
      a.ean === clean || a.internalCode?.toUpperCase() === upperQ ? 0 : 1;
    const bExact =
      b.ean === clean || b.internalCode?.toUpperCase() === upperQ ? 0 : 1;
    return aExact - bExact || a.name.localeCompare(b.name, "pt-BR");
  });

  return matches;
}

// === Persistência do Catálogo Offline ===

export async function saveCatalogCache(products: ProductDTO[]): Promise<void> {
  if (!hasIndexedDb()) {
    memoryCatalog.clear();
    for (const p of products) memoryCatalog.set(p.id, p);
    return;
  }

  try {
    const db = await openDb();
    const tx = db.transaction(STORE_CATALOG, "readwrite");
    const store = tx.objectStore(STORE_CATALOG);
    store.clear();
    for (const p of products) {
      store.put(p);
    }
    await idbTransactionDone(tx);
    db.close();
  } catch {
    // Fallback silencioso para memória
    memoryCatalog.clear();
    for (const p of products) memoryCatalog.set(p.id, p);
  }
}

export async function upsertCachedProduct(product: ProductDTO): Promise<void> {
  if (!hasIndexedDb()) {
    memoryCatalog.set(product.id, product);
    return;
  }
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_CATALOG, "readwrite");
    tx.objectStore(STORE_CATALOG).put(product);
    await idbTransactionDone(tx);
    db.close();
  } catch {
    memoryCatalog.set(product.id, product);
  }
}

export async function getCatalogCache(): Promise<ProductDTO[]> {
  if (!hasIndexedDb()) {
    return Array.from(memoryCatalog.values());
  }

  try {
    const db = await openDb();
    const tx = db.transaction(STORE_CATALOG, "readonly");
    const items = await idbRequest<ProductDTO[]>(
      tx.objectStore(STORE_CATALOG).getAll()
    );
    db.close();
    return items;
  } catch {
    return Array.from(memoryCatalog.values());
  }
}

// === Persistência da Fila Outbox (IndexedDB) ===

export async function enqueueOutboxOp(op: OutboxOperation): Promise<void> {
  if (!hasIndexedDb()) {
    memoryOutbox.set(op.id, op);
    return;
  }

  try {
    const db = await openDb();
    const tx = db.transaction(STORE_OUTBOX, "readwrite");
    tx.objectStore(STORE_OUTBOX).put(op);
    await idbTransactionDone(tx);
    db.close();
  } catch {
    memoryOutbox.set(op.id, op);
  }
}

export async function listOutboxOps(
  inventoryId?: string
): Promise<OutboxOperation[]> {
  let ops: OutboxOperation[];

  if (!hasIndexedDb()) {
    ops = Array.from(memoryOutbox.values());
  } else {
    try {
      const db = await openDb();
      const tx = db.transaction(STORE_OUTBOX, "readonly");
      ops = await idbRequest<OutboxOperation[]>(
        tx.objectStore(STORE_OUTBOX).getAll()
      );
      db.close();
    } catch {
      ops = Array.from(memoryOutbox.values());
    }
  }

  const filtered = inventoryId
    ? ops.filter((o) => o.inventoryId === inventoryId)
    : ops;

  return filtered.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function removeOutboxOp(id: string): Promise<void> {
  if (!hasIndexedDb()) {
    memoryOutbox.delete(id);
    return;
  }

  try {
    const db = await openDb();
    const tx = db.transaction(STORE_OUTBOX, "readwrite");
    tx.objectStore(STORE_OUTBOX).delete(id);
    await idbTransactionDone(tx);
    db.close();
  } catch {
    memoryOutbox.delete(id);
  }
}

export async function updateOutboxOp(op: OutboxOperation): Promise<void> {
  await enqueueOutboxOp(op);
}

export async function clearOutboxForInventory(
  inventoryId: string
): Promise<void> {
  const ops = await listOutboxOps(inventoryId);
  for (const op of ops) {
    await removeOutboxOp(op.id);
  }
}
