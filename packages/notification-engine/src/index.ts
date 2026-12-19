/** Provider-neutral notifications. Delivery occurs only through injected adapters. */
export type NotificationChannel = "email" | "in_app" | "webhook" | "sms";
export interface Notification {
  readonly id: string; readonly tenantId: string; readonly recipientId: string;
  readonly channel: NotificationChannel; readonly template: string;
  readonly data: Readonly<Record<string, string | number | boolean>>;
  readonly idempotencyKey: string; readonly scheduledAt?: string;
}
export type DeliveryResult = { readonly status: "sent"; readonly providerMessageId?: string } | { readonly status: "failed"; readonly retryable: boolean; readonly errorCode: string };
export interface NotificationAdapter { readonly channel: NotificationChannel; send(notification: Notification): Promise<DeliveryResult> }
export interface NotificationRetryPolicy { readonly maxAttempts?: number; readonly initialDelayMs?: number; readonly maxDelayMs?: number; readonly multiplier?: number }
export async function deliverWithRetry(adapter: NotificationAdapter, notification: Notification, policy: NotificationRetryPolicy = {}, wait: (milliseconds: number) => Promise<void> = ms => new Promise(resolve => setTimeout(resolve, ms))): Promise<DeliveryResult> {
  const attempts = policy.maxAttempts ?? 1;
  const initial = policy.initialDelayMs ?? 250;
  const maximum = policy.maxDelayMs ?? 5000;
  const multiplier = policy.multiplier ?? 2;
  if (!Number.isInteger(attempts) || attempts < 1 || initial < 0 || maximum < initial || multiplier < 1) throw new Error("Invalid notification retry policy");
  let last: DeliveryResult = { status: "failed", retryable: true, errorCode: "NO_ATTEMPT" };
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try { last = await adapter.send(notification); }
    catch { last = { status: "failed", retryable: true, errorCode: "ADAPTER_EXCEPTION" }; }
    if (last.status === "sent" || !last.retryable || attempt === attempts) return last;
    await wait(Math.min(maximum, initial * Math.pow(multiplier, attempt - 1)));
  }
  return last;
}
export interface NotificationDeliveryStore {
  get(key: string): Promise<DeliveryResult | null>;
  put(key: string, result: DeliveryResult): Promise<void>;
  execute(key: string, operation: () => Promise<DeliveryResult>): Promise<DeliveryResult>;
}
export interface NotificationScheduler { schedule(notification: Notification, at: string): Promise<string>; cancel(scheduleId: string): Promise<void> }
export interface NotificationScheduleStore { getOrCreate(key: string, create: () => Promise<string>): Promise<string> }
export interface NotificationPreferenceStore { allows(tenantId: string, recipientId: string, channel: NotificationChannel, template: string): Promise<boolean> }
export interface DispatchOutcome { readonly notificationId: string; readonly result: DeliveryResult | { readonly status: "suppressed"; readonly reason: string } | { readonly status: "scheduled"; readonly scheduleId: string } }
export class InMemoryScheduleStore implements NotificationScheduleStore {
  private readonly schedules = new Map<string, string>();
  private readonly pending = new Map<string, Promise<string>>();
  async getOrCreate(key: string, create: () => Promise<string>): Promise<string> {
    const saved = this.schedules.get(key); if (saved) return saved;
    const running = this.pending.get(key); if (running) return running;
    const task = Promise.resolve().then(create); this.pending.set(key, task);
    try { const id = await task; this.schedules.set(key, id); return id; }
    finally { if (this.pending.get(key) === task) this.pending.delete(key); }
  }
}
export class InMemoryDeliveryStore implements NotificationDeliveryStore {
  private readonly results = new Map<string, DeliveryResult>();
  private readonly pending = new Map<string, Promise<DeliveryResult>>();
  async execute(key: string, operation: () => Promise<DeliveryResult>): Promise<DeliveryResult> {
    const saved = this.results.get(key); if (saved) return saved;
    const running = this.pending.get(key); if (running) return running;
    const task = Promise.resolve().then(operation); this.pending.set(key, task);
    try { const result = await task; if (result.status === "sent" || !result.retryable) this.results.set(key, result); return result; }
    finally { if (this.pending.get(key) === task) this.pending.delete(key); }
  }
  async get(key: string) { return this.results.get(key) ?? null; }
  async put(key: string, result: DeliveryResult) { this.results.set(key, result); }
}
export class NotificationDispatcher {
  private readonly adapters: Map<NotificationChannel, NotificationAdapter>;
  constructor(adapters: readonly NotificationAdapter[], private readonly store: NotificationDeliveryStore, private readonly preferences?: NotificationPreferenceStore, private readonly scheduler?: NotificationScheduler, private readonly scheduleStore: NotificationScheduleStore = new InMemoryScheduleStore(), private readonly retryPolicy: NotificationRetryPolicy = { maxAttempts: 1 }) {
    this.adapters = new Map();
    for (const adapter of adapters) {
      if (this.adapters.has(adapter.channel)) throw new Error("Only one adapter may be registered per channel");
      this.adapters.set(adapter.channel, adapter);
    }
  }
  async dispatch(notification: Notification): Promise<DispatchOutcome> {
    if (!notification.id || !notification.tenantId || !notification.recipientId || !notification.idempotencyKey) throw new Error("Notification identity and idempotency key are required");
    const storeKey = notification.tenantId + ":" + notification.idempotencyKey;
    if (notification.scheduledAt && !Number.isFinite(Date.parse(notification.scheduledAt))) throw new Error("scheduledAt must be a valid date-time");
    if (this.preferences && !(await this.preferences.allows(notification.tenantId, notification.recipientId, notification.channel, notification.template))) return { notificationId: notification.id, result: { status: "suppressed", reason: "recipient_preference" } };
    if (notification.scheduledAt && Date.parse(notification.scheduledAt) > Date.now()) {
      if (!this.scheduler) return { notificationId: notification.id, result: { status: "suppressed", reason: "scheduler_not_configured" } };
      const scheduleId = await this.scheduleStore.getOrCreate(storeKey, () => this.scheduler!.schedule(notification, notification.scheduledAt!));
      return { notificationId: notification.id, result: { status: "scheduled", scheduleId } };
    }
    const existing = await this.store.get(storeKey);
    if (existing) return { notificationId: notification.id, result: existing };
    const adapter = this.adapters.get(notification.channel);
    if (!adapter) return { notificationId: notification.id, result: { status: "failed", retryable: false, errorCode: "ADAPTER_NOT_CONFIGURED" } };
    const result = await this.store.execute(storeKey, () => deliverWithRetry(adapter, notification, this.retryPolicy));
    return { notificationId: notification.id, result };
  }
}
