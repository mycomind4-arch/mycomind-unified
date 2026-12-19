import test from "node:test";
import assert from "node:assert/strict";
import { createRequestContext, authorize, tenantRepository, BackendError, InMemoryIdempotencyStore } from "../dist/index.js";

test("backend enforces authentication, permission and tenant scope", async () => {
  const ctx = createRequestContext({ requestId: "req-1", principal: { subjectId: "u1", tenantId: "t1", roles: ["admin"], permissions: ["records:read"], authenticatedAt: new Date().toISOString() } });
  assert.equal(authorize(ctx, "records:read").tenantId, "t1");
  assert.throws(() => authorize(ctx, "records:write"), BackendError);
  assert.throws(() => authorize(ctx, "records:read", "t2"), e => e.code === "TENANT_SCOPE");
  assert.throws(() => authorize(createRequestContext({ requestId: "r2" }), "x"), e => e.code === "UNAUTHENTICATED");
});

test("tenant repository scopes every operation and rejects cross-tenant writes", async () => {
  const rows = new Map();
  const repo = {
    get: async (tenantId, id) => rows.get(tenantId + ":" + id) ?? null,
    list: async tenantId => [...rows.values()].filter(row => row.tenantId === tenantId),
    insert: async (tenantId, row) => rows.set(tenantId + ":" + row.id, row),
    update: async (tenantId, row) => rows.set(tenantId + ":" + row.id, row),
    delete: async (tenantId, id) => rows.delete(tenantId + ":" + id)
  };
  const ctx = createRequestContext({ requestId: "r", principal: { subjectId: "u", tenantId: "a", roles: [], permissions: ["record:read", "record:write"], authenticatedAt: new Date().toISOString() } });
  const scoped = tenantRepository(ctx, { read: "record:read", write: "record:write" }, repo);
  await scoped.insert({ id: "1", tenantId: "a", label: "safe" });
  assert.equal((await scoped.get("1")).label, "safe");
  assert.throws(() => scoped.insert({ id: "2", tenantId: "b", label: "escape" }), e => e.code === "TENANT_SCOPE");
  assert.equal((await scoped.list()).length, 1);
});

test("idempotency coalesces concurrent calls and allows retry after failure", async () => {
  const store = new InMemoryIdempotencyStore();
  let calls = 0;
  const [a, b] = await Promise.all([store.execute("k", async () => { calls++; await new Promise(r => setTimeout(r, 5)); return 7; }), store.execute("k", async () => { calls++; return 8; })]);
  assert.deepEqual([a, b, calls], [7, 7, 1]);
  await assert.rejects(store.execute("retry", async () => { throw new Error("no"); }));
  assert.equal(await store.execute("retry", async () => 9), 9);
});
