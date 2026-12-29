import { beforeEach, describe, expect, it } from "vitest";
import {
  createSessionToken,
  sanitizeRedirectPath,
  timingSafeEqualStr,
  verifySessionToken,
} from "@/lib/auth";
import {
  clearIdempotencyStore,
  runWithIdempotency,
  type IdempotencyBackend,
} from "@/lib/idempotency";

describe("Autenticação (HMAC-SHA256) e Idempotência Persistente", () => {
  beforeEach(() => {
    clearIdempotencyStore();
  });

  it("gera e valida token de sessão assinado e rejeita adulteração ou segredo incorreto", async () => {
    const secret = "super-secret-key-for-tests-1234567890";
    const token = await createSessionToken("admin", secret, 7);

    const valid = await verifySessionToken(token, secret);
    expect(valid).not.toBeNull();
    expect(valid?.u).toBe("admin");

    // Segredo errado
    const wrongSecret = await verifySessionToken(token, "outro-segredo");
    expect(wrongSecret).toBeNull();

    // Token adulterado
    const [payload, sig] = token.split(".");
    const tampered = `${payload}x.${sig}`;
    expect(await verifySessionToken(tampered, secret)).toBeNull();
  });

  it("rejeita token expirado", async () => {
    const secret = "secret-exp-test";
    const expired = await createSessionToken("admin", secret, -1);
    expect(await verifySessionToken(expired, secret)).toBeNull();
  });

  it("sanitiza URLs de redirecionamento bloqueando open redirects", () => {
    expect(sanitizeRedirectPath("/inventories/123?sort=name")).toBe(
      "/inventories/123?sort=name"
    );
    expect(sanitizeRedirectPath("//evil.com")).toBe("/");
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/");
    expect(sanitizeRedirectPath("/login")).toBe("/");
    expect(sanitizeRedirectPath("/api/inventories")).toBe("/");
    expect(sanitizeRedirectPath(null)).toBe("/");
  });

  it("compara credenciais em tempo constante", () => {
    expect(timingSafeEqualStr("senha-segura", "senha-segura")).toBe(true);
    expect(timingSafeEqualStr("senha-segura", "senha-segurA")).toBe(false);
    expect(timingSafeEqualStr("curta", "bem-mais-longa")).toBe(false);
  });

  it("recupera resposta idempotente do backend persistente após reinício da memória (simula restart do container)", async () => {
    const fakeDb = new Map<
      string,
      { status: number; body: unknown; expiresAt: number }
    >();

    const backend: IdempotencyBackend = {
      async find(key) {
        return fakeDb.get(key) ?? null;
      },
      async save(key, entry) {
        fakeDb.set(key, entry);
      },
    };

    let executions = 0;
    const executor = async () => {
      executions += 1;
      return { status: 200, body: { id: "item-1", quantity: 10 } };
    };

    // 1ª chamada grava na memória e no banco persistente
    const first = await runWithIdempotency(
      "inv:1:op-restart-safe",
      executor,
      60_000,
      { backend }
    );
    expect(first.replayed).toBe(false);
    expect(executions).toBe(1);
    expect(fakeDb.size).toBe(1);

    // Simula reinício do container Docker (limpa cache RAM)
    clearIdempotencyStore();

    // 2ª chamada recupera do banco sem reexecutar o executor
    const second = await runWithIdempotency(
      "inv:1:op-restart-safe",
      executor,
      60_000,
      { backend }
    );
    expect(second.replayed).toBe(true);
    expect(second.status).toBe(200);
    expect(second.body).toEqual({ id: "item-1", quantity: 10 });
    expect(executions).toBe(1);
  });
});
