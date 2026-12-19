/** Provider-neutral backend contracts. No database, auth vendor, or network dependency. */

export type Permission = string;
export interface Principal {
  readonly subjectId: string;
  readonly tenantId: string;
  readonly roles: readonly string[];
  readonly permissions: readonly Permission[];
  readonly authenticatedAt: string;
}
export interface RequestContext {
  readonly requestId: string;
  readonly principal?: Principal;
  readonly startedAt: string;
}
export class BackendError extends Error {
  constructor(readonly code: "INVALID_CONTEXT" | "UNAUTHENTICATED" | "FORBIDDEN" | "TENANT_SCOPE" | "CONFLICT", message: string) {
    super(message); this.name = "BackendError";
  }
}
export function createRequestContext(input: { requestId: string; principal?: Principal; now?: Date }): RequestContext {
  if (!input.requestId.trim()) throw new BackendError("INVALID_CONTEXT", "requestId is required");
  const context: RequestContext = { requestId: input.requestId, startedAt: (input.now ?? new Date()).toISOString() };
  return input.principal ? { ...context, principal: input.principal } : context;
}
export function requirePrincipal(context: RequestContext): Principal {
  if (!context.principal) throw new BackendError("UNAUTHENTICATED", "Authentication is required");
  return context.principal;
}
export function authorize(context: RequestContext, permission: Permission, tenantId?: string): Principal {
  const principal = requirePrincipal(context);
  if (tenantId !== undefined && tenantId !== principal.tenantId) throw new BackendError("TENANT_SCOPE", "The requested tenant is outside this principal's scope");
  if (!principal.permissions.includes(permission) && !principal.permissions.includes("*")) throw new BackendError("FORBIDDEN", "Required permission is missing");
  return principal;
}
export interface Session {
  readonly id: string; readonly subjectId: string; readonly tenantId: string;
  readonly createdAt: string; readonly expiresAt: string; readonly revokedAt?: string;
}
export interface SessionStore {
  get(id: string): Promise<Session | null>;
  put(session: Session): Promise<void>;
  revoke(id: string, at: string): Promise<void>;
}
export interface PasswordHasher {
  hash(plainText: string): Promise<string>;
  verify(plainText: string, encodedHash: string): Promise<boolean>;
}
export interface TokenSigner {
  sign(claims: Record<string, unknown>, expiresInSeconds: number): Promise<string>;
  verify(token: string): Promise<Record<string, unknown> | null>;
}
export interface TransactionManager {
  run<T>(work: () => Promise<T>): Promise<T>;
}
export interface TenantRecord { readonly id: string; readonly tenantId: string }
export interface TenantRepository<T extends TenantRecord> {
  get(tenantId: string, id: string): Promise<T | null>;
  list(tenantId: string): Promise<readonly T[]>;
  insert(tenantId: string, record: T): Promise<void>;
  update(tenantId: string, record: T): Promise<void>;
  delete(tenantId: string, id: string): Promise<boolean>;
}
export function tenantRepository<T extends TenantRecord>(context: RequestContext, permissions: { readonly read: Permission; readonly write: Permission }, repository: TenantRepository<T>) {
  const principal = requirePrincipal(context);
  const tenantId = principal.tenantId;
  const read = () => authorize(context, permissions.read);
  const write = () => authorize(context, permissions.write);
  return {
    get: (id: string) => { read(); return repository.get(tenantId, id); },
    list: () => { read(); return repository.list(tenantId); },
    insert: (record: T) => {
      write();
      if (record.tenantId !== tenantId) throw new BackendError("TENANT_SCOPE", "Record tenant does not match request tenant");
      return repository.insert(tenantId, record);
    },
    update: (record: T) => {
      write();
      if (record.tenantId !== tenantId) throw new BackendError("TENANT_SCOPE", "Record tenant does not match request tenant");
      return repository.update(tenantId, record);
    },
    delete: (id: string) => { write(); return repository.delete(tenantId, id); }
  };
}
/** Coalesces concurrent retries. Failed operations are evicted so callers can retry. */
export class InMemoryIdempotencyStore {
  private readonly pending = new Map<string, Promise<unknown>>();
  async execute<T>(key: string, operation: () => Promise<T>): Promise<T> {
    if (!key.trim()) throw new BackendError("INVALID_CONTEXT", "Idempotency key is required");
    const existing = this.pending.get(key);
    if (existing) return existing as Promise<T>;
    const task = Promise.resolve().then(operation);
    this.pending.set(key, task);
    try { return await task; }
    catch (error) { if (this.pending.get(key) === task) this.pending.delete(key); throw error; }
  }
  forget(key: string): void { this.pending.delete(key); }
  get size(): number { return this.pending.size; }
}
