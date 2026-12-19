/** Schema-driven form validation and optimistic draft persistence. */
export type FormValue = string | number | boolean | readonly string[] | null;
export type FormValues = Readonly<Record<string, FormValue>>;
export type FormFieldType = "text" | "textarea" | "email" | "number" | "date" | "boolean" | "select" | "multiselect";
export interface FormField {
  readonly id: string; readonly type: FormFieldType; readonly label: string;
  readonly required?: boolean; readonly minLength?: number; readonly maxLength?: number;
  readonly min?: number; readonly max?: number; readonly options?: readonly string[];
  readonly visibleWhen?: { readonly field: string; readonly equals: FormValue };
}
export interface FormSchema { readonly id: string; readonly version: number; readonly fields: readonly FormField[] }
export interface FieldIssue { readonly field: string; readonly code: string; readonly message: string }
export interface FormValidation { readonly valid: boolean; readonly values: FormValues; readonly issues: readonly FieldIssue[]; readonly visibleFields: readonly string[] }
export type ValidationMode = "draft" | "submit";
export class FormConflictError extends Error { constructor(message: string) { super(message); this.name = "FormConflictError"; } }
function isVisible(field: FormField, values: FormValues): boolean {
  return !field.visibleWhen || values[field.visibleWhen.field] === field.visibleWhen.equals;
}
export function validateForm(schema: FormSchema, values: FormValues, options: { readonly mode?: ValidationMode } = {}): FormValidation {
  const issues: FieldIssue[] = [];
  const ids = new Set<string>();
  if (!schema.id.trim() || !Number.isInteger(schema.version) || schema.version < 1) issues.push({ field: "$schema", code: "SCHEMA_IDENTITY", message: "Schema requires an ID and positive integer version" });
  for (const field of schema.fields) {
    if (!field.id.trim() || ids.has(field.id)) issues.push({ field: field.id, code: "SCHEMA_FIELD_ID", message: "Field IDs must be non-empty and unique" });
    ids.add(field.id);
  }
  for (const field of schema.fields) if (field.visibleWhen && !schema.fields.some(candidate => candidate.id === field.visibleWhen?.field)) issues.push({ field: field.id, code: "SCHEMA_CONDITION", message: "Visibility condition references an unknown field" });
  const known = new Set(schema.fields.map(f => f.id));
  for (const key of Object.keys(values)) if (!known.has(key)) issues.push({ field: key, code: "UNKNOWN_FIELD", message: "This field is not part of the form schema" });
  const visibleFields: string[] = [];
  const normalizedValues: Record<string, FormValue> = {};
  for (const field of schema.fields) {
    if (!isVisible(field, values)) continue;
    visibleFields.push(field.id);
    const value = values[field.id];
    const empty = value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);
    const add = (code: string, message: string) => issues.push({ field: field.id, code, message });
    if (field.required && empty && (options.mode ?? "submit") === "submit") { add("REQUIRED", field.label + " is required"); continue; }
    if (empty) continue;
    normalizedValues[field.id] = value as FormValue;
    if (field.type === "email" && (typeof value !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) add("EMAIL", "Enter a valid email address");
    if ((field.type === "text" || field.type === "textarea" || field.type === "email") && typeof value === "string") {
      if (field.minLength !== undefined && value.length < field.minLength) add("MIN_LENGTH", "Value is shorter than the minimum length");
      if (field.maxLength !== undefined && value.length > field.maxLength) add("MAX_LENGTH", "Value exceeds the maximum length");
    }
    if (field.type === "number") {
      if (typeof value !== "number" || !Number.isFinite(value)) add("NUMBER", "Enter a valid number");
      else {
        if (field.min !== undefined && value < field.min) add("MIN", "Value is below the minimum");
        if (field.max !== undefined && value > field.max) add("MAX", "Value exceeds the maximum");
      }
    }
    if (field.type === "date" && (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value + "T00:00:00Z")) || new Date(value + "T00:00:00Z").toISOString().slice(0, 10) !== value)) add("DATE", "Enter a valid date in YYYY-MM-DD format");
    if (field.type === "boolean" && typeof value !== "boolean") add("BOOLEAN", "Enter true or false");
    if (field.type === "select" && (!field.options?.includes(value as string) || typeof value !== "string")) add("OPTION", "Select an available option");
    if (field.type === "multiselect" && (!Array.isArray(value) || value.some(v => typeof v !== "string" || !field.options?.includes(v)))) add("OPTIONS", "Choose only available options");
  }
  return { valid: issues.length === 0, values: normalizedValues, issues, visibleFields };
}
export interface FormDraft { readonly id: string; readonly tenantId: string; readonly schemaId: string; readonly schemaVersion: number; readonly values: FormValues; readonly version: number; readonly updatedAt: string }
export interface FormDraftStore {
  get(tenantId: string, id: string): Promise<FormDraft | null>;
  save(draft: FormDraft, expectedVersion: number): Promise<FormDraft>;
}
export class InMemoryFormDraftStore implements FormDraftStore {
  private readonly drafts = new Map<string, FormDraft>();
  async get(tenantId: string, id: string): Promise<FormDraft | null> { const item = this.drafts.get(tenantId + ":" + id); return item ?? null; }
  async save(draft: FormDraft, expectedVersion: number): Promise<FormDraft> {
    const key = draft.tenantId + ":" + draft.id;
    const current = this.drafts.get(key);
    const actual = current?.version ?? 0;
    if (actual !== expectedVersion) throw new FormConflictError("Draft changed since it was loaded");
    if (!draft.tenantId || !draft.id || !draft.schemaId) throw new FormConflictError("Draft identity is incomplete");
    const saved = { ...draft, version: actual + 1, updatedAt: new Date().toISOString() };
    this.drafts.set(key, saved);
    return saved;
  }
}
export async function saveValidatedDraft(input: { store: FormDraftStore; schema: FormSchema; draft: Omit<FormDraft, "version" | "updatedAt">; expectedVersion: number }): Promise<FormDraft> {
  if (input.draft.schemaId !== input.schema.id || input.draft.schemaVersion !== input.schema.version) throw new FormConflictError("Draft schema identity or version does not match");
  const result = validateForm(input.schema, input.draft.values, { mode: "draft" });
  if (!result.valid) throw new FormConflictError("Draft validation failed: " + result.issues.map(i => i.field + ":" + i.code).join(", "));
  return input.store.save({ ...input.draft, values: result.values, version: input.expectedVersion, updatedAt: new Date().toISOString() }, input.expectedVersion);
}
