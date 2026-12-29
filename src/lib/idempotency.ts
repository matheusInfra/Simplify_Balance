import type { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";

interface CachedResponse {
  status: number;
  body: unknown;
  expiresAt: number;
}

export interface IdempotencyBackend {
  find(key: string): Promise<CachedResponse | null>;
  save(key: string, entry: CachedResponse): Promise<void>;
  pruneExpired?(now: Date): Promise<void>;
}

interface IdempotencyStore {
  completed: Map<string, CachedResponse>;
  inFlight: Map<string, Promise<CachedResponse>>;
  writesSincePrune: number;
}

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas (cobre turnos inteiros e reconexões offline)
const MAX_MEMORY_ENTRIES = 2000;
const PRUNE_EVERY_N_WRITES = 50;

const globalForIdempotency = globalThis as unknown as {
  __simplifyBalanceIdempotency?: IdempotencyStore;
};

function getStore(): IdempotencyStore {
  if (!globalForIdempotency.__simplifyBalanceIdempotency) {
    globalForIdempotency.__simplifyBalanceIdempotency = {
      completed: new Map(),
      inFlight: new Map(),
      writesSincePrune: 0,
    };
  }
  return globalForIdempotency.__simplifyBalanceIdempotency;
}

function pruneMemory(store: IdempotencyStore, now: number) {
  for (const [k, entry] of store.completed.entries()) {
    if (entry.expiresAt <= now) {
      store.completed.delete(k);
    }
  }
  while (store.completed.size > MAX_MEMORY_ENTRIES) {
    const oldestKey = store.completed.keys().next().value;
    if (!oldestKey) break;
    store.completed.delete(oldestKey);
  }
}

const prismaIdempotencyBackend: IdempotencyBackend = {
  async find(key: string): Promise<CachedResponse | null> {
    const record = await prisma.idempotencyRecord.findUnique({
      where: { key },
    });
    if (!record) return null;
    return {
      status: record.status,
      body: record.body,
      expiresAt: record.expiresAt.getTime(),
    };
  },
  async save(key: string, entry: CachedResponse): Promise<void> {
    const payload = (entry.body ?? null) as Prisma.InputJsonValue;
    await prisma.idempotencyRecord.upsert({
      where: { key },
      update: {
        status: entry.status,
        body: payload,
        expiresAt: new Date(entry.expiresAt),
      },
      create: {
        key,
        status: entry.status,
        body: payload,
        expiresAt: new Date(entry.expiresAt),
      },
    });
  },
  async pruneExpired(now: Date): Promise<void> {
    await prisma.idempotencyRecord.deleteMany({
      where: { expiresAt: { lt: now } },
    });
  },
};

function resolveDefaultBackend(): IdempotencyBackend | null {
  if (process.env.VITEST === "true" || process.env.NODE_ENV === "test") {
    return null;
  }
  const dbUrl = process.env.DATABASE_URL ?? "";
  if (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://")) {
    return prismaIdempotencyBackend;
  }
  return null;
}

/**
 * Executa uma operação com proteção de idempotência híbrida (Memória + PostgreSQL).
 * - Deduplica requisições concorrentes in-flight com a mesma `key`.
 * - Consulta cache em RAM e, em caso de restart do container, recupera o resultado salvo no PostgreSQL.
 * - Só memoriza respostas 2xx (erros 4xx/5xx podem ser corrigidos e reenviados).
 */
export async function runWithIdempotency(
  key: string | null | undefined,
  executor: () => Promise<{ status: number; body: unknown }>,
  ttlMs = DEFAULT_TTL_MS,
  options?: { backend?: IdempotencyBackend | null }
): Promise<{ status: number; body: unknown; replayed: boolean }> {
  const cleanKey = key?.trim();
  if (!cleanKey) {
    const fresh = await executor();
    return { ...fresh, replayed: false };
  }

  const backend =
    options && "backend" in options ? options.backend : resolveDefaultBackend();

  const store = getStore();
  const now = Date.now();
  pruneMemory(store, now);

  // 1. Fast path em memória
  const cached = store.completed.get(cleanKey);
  if (cached && cached.expiresAt > now) {
    return { status: cached.status, body: cached.body, replayed: true };
  }

  // 2. Deduplicação in-flight concorrente
  const existingFlight = store.inFlight.get(cleanKey);
  if (existingFlight) {
    const result = await existingFlight;
    return { status: result.status, body: result.body, replayed: true };
  }

  // 3. Lookup persistente no PostgreSQL (sobrevive a reinícios do container)
  if (backend) {
    try {
      const persisted = await backend.find(cleanKey);
      if (persisted && persisted.expiresAt > now) {
        store.completed.set(cleanKey, persisted);
        return {
          status: persisted.status,
          body: persisted.body,
          replayed: true,
        };
      }
    } catch (err) {
      console.warn("[idempotency] Falha ao consultar registro persistente:", err);
    }
  }

  const flightPromise = executor().then(async (res) => {
    const entry: CachedResponse = {
      status: res.status,
      body: res.body,
      expiresAt: Date.now() + ttlMs,
    };

    if (res.status >= 200 && res.status < 300) {
      store.completed.set(cleanKey, entry);

      if (backend) {
        try {
          await backend.save(cleanKey, entry);
          store.writesSincePrune += 1;
          if (
            backend.pruneExpired &&
            store.writesSincePrune >= PRUNE_EVERY_N_WRITES
          ) {
            store.writesSincePrune = 0;
            backend.pruneExpired(new Date()).catch(() => {});
          }
        } catch (err) {
          console.warn(
            "[idempotency] Falha ao persistir chave no banco (mantida em RAM):",
            err
          );
        }
      }
    }

    return entry;
  });

  store.inFlight.set(cleanKey, flightPromise);

  try {
    const result = await flightPromise;
    return { status: result.status, body: result.body, replayed: false };
  } finally {
    store.inFlight.delete(cleanKey);
  }
}

export function clearIdempotencyStore() {
  const store = getStore();
  store.completed.clear();
  store.inFlight.clear();
  store.writesSincePrune = 0;
}
