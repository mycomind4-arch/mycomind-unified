# Backend Foundation

Provider-neutral server-side contracts for request identity, permission checks, tenant-scoped repositories, session stores, password hashing, token signing, transactions and idempotent work.

## Example

```ts
import { createRequestContext, tenantRepository } from "@mycomind/backend-foundation";

const context = createRequestContext({ requestId, principal });
const records = tenantRepository(context, { read: "records:read", write: "records:write" }, repository);
const rows = await records.list();
```

The caller must authenticate the principal before constructing the context. The engine does not issue credentials, hash passwords or verify JWTs itself; inject reviewed implementations of `PasswordHasher`, `TokenSigner` and `SessionStore`. Use the database transaction manager for multi-record writes.

The in-memory idempotency implementation coalesces concurrent work only within one process. Use a durable atomic implementation for multi-instance production.
