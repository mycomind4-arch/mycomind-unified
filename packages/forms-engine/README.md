# Universal Forms Engine

Schema-driven form contracts with typed values, conditional visibility, server-side validation, normalized visible-field values and optimistic draft persistence.

## Example

```ts
import { validateForm, saveValidatedDraft } from "@mycomind/forms-engine";

const validation = validateForm(schema, submittedValues); // submit mode
if (!validation.valid) return validation.issues;
await saveValidatedDraft({ store, schema, draft, expectedVersion });
```

Draft saving intentionally permits incomplete required fields while still validating supplied values. Hidden conditional fields are excluded from normalized values. Submission validation is strict by default. A database-backed `FormDraftStore` must enforce the version check atomically.

This is the data/validation engine, not a React form renderer. Pair it with MyComind UI Components or Legal & Evidence Components.
