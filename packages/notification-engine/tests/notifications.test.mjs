import test from "node:test";
import assert from "node:assert/strict";
import { NotificationDispatcher, InMemoryDeliveryStore, deliverWithRetry } from "../dist/index.js";

const notice = { id: "n1", tenantId: "t1", recipientId: "u1", channel: "email", template: "deadline", data: { date: "2026-12-10" }, idempotencyKey: "mail:n1" };

test("dispatcher sends once and returns stored idempotent result", async () => {
  let sends = 0;
  const dispatcher = new NotificationDispatcher([{ channel: "email", send: async () => { sends++; return { status: "sent", providerMessageId: "p1" }; } }], new InMemoryDeliveryStore());
  const a = await dispatcher.dispatch(notice);
  const b = await dispatcher.dispatch(notice);
  assert.equal(a.result.status, "sent");
  assert.deepEqual(a.result, b.result);
  assert.equal(sends, 1);
});

test("dispatcher respects preferences and reports missing adapters", async () => {
  const blocked = new NotificationDispatcher([{ channel: "email", send: async () => ({ status: "sent" }) }], new InMemoryDeliveryStore(), { allows: async () => false });
  assert.deepEqual((await blocked.dispatch(notice)).result, { status: "suppressed", reason: "recipient_preference" });
  const missing = new NotificationDispatcher([], new InMemoryDeliveryStore());
  assert.equal((await missing.dispatch(notice)).result.errorCode, "ADAPTER_NOT_CONFIGURED");
});

test("retryable failures are not permanently cached", async () => {
  let sends = 0;
  const dispatcher = new NotificationDispatcher([{ channel: "email", send: async () => (++sends === 1 ? { status: "failed", retryable: true, errorCode: "TEMP" } : { status: "sent" }) }], new InMemoryDeliveryStore());
  assert.equal((await dispatcher.dispatch(notice)).result.status, "failed");
  assert.equal((await dispatcher.dispatch(notice)).result.status, "sent");
});

test("concurrent dispatch coalesces sends and future delivery schedules once", async () => {
  let sends = 0, schedules = 0;
  const store = new InMemoryDeliveryStore();
  const dispatcher = new NotificationDispatcher([{ channel: "email", send: async () => { sends++; await new Promise(r => setTimeout(r, 5)); return { status: "sent" }; } }], store, undefined, { schedule: async () => { schedules++; return "schedule-1"; }, cancel: async () => {} });
  await Promise.all([dispatcher.dispatch({ ...notice, idempotencyKey: "parallel" }), dispatcher.dispatch({ ...notice, idempotencyKey: "parallel" })]);
  assert.equal(sends, 1);
  const future = { ...notice, id: "future", idempotencyKey: "future", scheduledAt: "2099-01-01T00:00:00.000Z" };
  const a = await dispatcher.dispatch(future), b = await dispatcher.dispatch(future);
  assert.deepEqual(a.result, { status: "scheduled", scheduleId: "schedule-1" });
  assert.deepEqual(a.result, b.result);
  assert.equal(schedules, 1);
});

test("recipient opt-out suppresses even scheduled notifications", async () => {
  let schedules = 0;
  const dispatcher = new NotificationDispatcher([], new InMemoryDeliveryStore(), { allows: async () => false }, { schedule: async () => { schedules++; return "s"; }, cancel: async () => {} });
  const result = await dispatcher.dispatch({ ...notice, scheduledAt: "2099-01-01T00:00:00.000Z" });
  assert.equal(result.result.reason, "recipient_preference");
  assert.equal(schedules, 0);
});

test("retry policy retries transient provider failures and stops after success", async () => {
  let attempts = 0, waits = 0;
  const result = await deliverWithRetry({ channel: "email", send: async () => (++attempts < 3 ? { status: "failed", retryable: true, errorCode: "TEMP" } : { status: "sent" }) }, notice, { maxAttempts: 3, initialDelayMs: 5, maxDelayMs: 20 }, async () => { waits++; });
  assert.equal(result.status, "sent");
  assert.equal(attempts, 3);
  assert.equal(waits, 2);
});
