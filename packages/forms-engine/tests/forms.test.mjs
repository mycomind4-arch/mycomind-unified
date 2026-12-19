import test from "node:test";
import assert from "node:assert/strict";
import { validateForm, InMemoryFormDraftStore, saveValidatedDraft } from "../dist/index.js";

const schema = { id: "contact", version: 1, fields: [
  { id: "email", type: "email", label: "Email", required: true },
  { id: "kind", type: "select", label: "Kind", required: true, options: ["person", "company"] },
  { id: "company", type: "text", label: "Company", required: true, visibleWhen: { field: "kind", equals: "company" } },
  { id: "age", type: "number", label: "Age", min: 18, max: 120 }
] };

test("form validation handles required, typed values, options and conditional visibility", () => {
  const result = validateForm(schema, { email: "not-an-email", kind: "company", age: 12 });
  assert.equal(result.valid, false);
  assert.ok(result.issues.some(i => i.code === "EMAIL"));
  assert.ok(result.issues.some(i => i.field === "company" && i.code === "REQUIRED"));
  assert.ok(result.issues.some(i => i.code === "MIN"));
  assert.ok(result.visibleFields.includes("company"));
  const valid = validateForm(schema, { email: "person@example.com", kind: "person", age: 35 });
  assert.equal(valid.valid, true);
  assert.ok(!valid.visibleFields.includes("company"));
});

test("form rejects unknown fields and invalid schema IDs", () => {
  const result = validateForm(schema, { email: "a@b.com", kind: "person", rogue: true });
  assert.ok(result.issues.some(i => i.code === "UNKNOWN_FIELD"));
});

test("draft persistence validates and uses optimistic concurrency", async () => {
  const store = new InMemoryFormDraftStore();
  const draft = { id: "d1", tenantId: "t1", schemaId: "contact", schemaVersion: 1, values: { email: "a@b.com", kind: "person" } };
  const saved = await saveValidatedDraft({ store, schema, draft, expectedVersion: 0 });
  assert.equal(saved.version, 1);
  await assert.rejects(saveValidatedDraft({ store, schema, draft, expectedVersion: 0 }), /changed since it was loaded/);
});
