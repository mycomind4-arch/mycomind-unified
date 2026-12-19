# Notification Engine

Provider-neutral dispatch contracts for email, in-app, webhook and SMS; preference checks; idempotent concurrent delivery; configurable transient-failure retries; and scheduled notifications.

## Example

```ts
import { NotificationDispatcher, InMemoryDeliveryStore } from "@mycomind/notification-engine";

const dispatcher = new NotificationDispatcher(adapters, deliveryStore, preferences, scheduler, scheduleStore, { maxAttempts: 3 });
const outcome = await dispatcher.dispatch(notification);
```

Adapters own provider API calls and provider-specific receipts. Preference checks run before immediate or scheduled delivery. Delivery stores must implement atomic execute; schedule stores must implement atomic get-or-create. The in-memory stores coalesce calls only within one process and are not durable.

The retry policy defaults to one attempt. Applications opt into retries and provide suitable backoff limits for their provider's rate limits and retry semantics. No email, SMS or webhook provider is bundled. Applications must implement consent, suppression, retry/backoff, retention and compliance requirements appropriate to their jurisdiction and use case.
